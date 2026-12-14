/* ==========================================================================
   AKSARA — Logika Keuangan (Tahap 3): tarif, loket SPP & biaya lain, kuitansi,
   jurnal kas, tunggakan, notifikasi WhatsApp (Fonnte) lewat ANTREAN.
   Pengiriman WA TIDAK pernah dilakukan di sini: logika hanya menulis baris
   ANTRIAN_NOTIF; pengiriman dilakukan pemicu 1 menit / notif.kuras di luar lock.
   ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};

CC.NAMA_BULAN = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
CC.BULAN_TA = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];            // urutan bulan dalam satu tahun ajaran
CC.tahunBulan = function (ta, bulan) { var a = String(ta).split('/'); return Number(bulan) >= 7 ? Number(a[0]) : Number(a[1]); };
CC.kunciBulan = function (ta, bulan) { return CC.tahunBulan(ta, bulan) + '-' + CC.pad(Number(bulan)); };   // 2025-07
CC.taDariTanggal = function (tgl) { var y = Number(String(tgl).slice(0, 4)), m = Number(String(tgl).slice(5, 7)); return m >= 7 ? y + '/' + (y + 1) : (y - 1) + '/' + y; };
CC.rupiah = function (n) { var s = String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return 'Rp ' + s; };

/* ---------- Nomor HP: simpan 08…, kirim 62… (normalisasi 3 titik) ---------- */
CC.hp08 = function (v) { v = String(v || '').replace(/[^\d+]/g, '').replace(/^\+/, ''); if (/^62/.test(v)) v = '0' + v.slice(2); else if (/^8/.test(v)) v = '0' + v; return v; };
CC.hp62 = function (v) { v = CC.hp08(v); return v ? '62' + v.slice(1) : ''; };
CC.hpValid = function (v) { return /^628\d{7,12}$/.test(CC.hp62(v)); };

/* ---------- Pengaturan notifikasi (kelas C: di CONFIG; token di Script Properties) ---------- */
CC.NOTIF_BAWAAN = {
  wa_aktif: false,
  matriks: { PEMBAYARAN_DITERIMA: true, PENGINGAT_TUNGGAKAN: true },
  template: {
    PEMBAYARAN_DITERIMA: 'Yth. Orang tua/wali {nama_siswa} ({kelas}),\nPembayaran sebesar *{total}* telah kami terima pada {tanggal} dengan nomor kuitansi {no_kuitansi}.\nRincian: {rincian}\nTerima kasih.\n— Bendahara {nama_sekolah}',
    PENGINGAT_TUNGGAKAN: 'Yth. Orang tua/wali {nama_siswa} ({kelas}),\nKami informasikan masih terdapat tunggakan pembayaran untuk {bulan_tunggakan} sebesar *{nominal_tunggakan}*.\nMohon dapat diselesaikan di loket bendahara. Abaikan pesan ini bila sudah membayar.\n— Bendahara {nama_sekolah}'
  },
  per_menit: 8, jeda_min: 3, jeda_maks: 8
};
CC.notifCfg = function () {
  var c = CC.cfg('notif', {}), o = JSON.parse(JSON.stringify(CC.NOTIF_BAWAAN));
  ['wa_aktif', 'per_menit', 'jeda_min', 'jeda_maks'].forEach(function (k) { if (c[k] !== undefined) o[k] = c[k]; });
  Object.keys(o.matriks).forEach(function (k) { if (c.matriks && c.matriks[k] !== undefined) o.matriks[k] = !!c.matriks[k]; });
  Object.keys(o.template).forEach(function (k) { if (c.template && c.template[k]) o.template[k] = c.template[k]; });
  return o;
};
CC.isiTemplate = function (t, v) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined ? v[k] : m; }); };
/* Masukkan pesan ke antrean (1 insert untuk banyak pesan). Kembalikan jumlah yang diantrekan. */
CC.antrekanWA = function (event, daftar) {
  var n = CC.notifCfg();
  if (!n.wa_aktif || !n.matriks[event]) return 0;
  var rows = [];
  daftar.forEach(function (d) {
    if (!CC.hpValid(d.hp)) return;
    rows.push({ id: CC.id('N'), kanal: 'WA', tujuan: CC.hp62(d.hp), nama: d.nama || '', pesan: CC.isiTemplate(n.template[event], d.vars || {}), event: event,
      ref_id: d.ref || '', status: 'Antri', percobaan: 0, dibuat: CC.waktu() });
  });
  if (rows.length) { CC.env.db.insert('ANTRIAN_NOTIF', rows); CC.env.antreanBaru(rows.length); }
  return rows.length;
};

/* ========================================================================
   TARIF
   ======================================================================== */
CC.tarifPublik = function (t) { return { id: t.id, ta: t.ta, nama: t.nama, kategori: t.kategori, nominal: Number(t.nominal || 0), jatuh_tempo: t.jatuh_tempo || '', bulanan: String(t.bulanan) === '1', aktif: String(t.aktif) !== '0', tingkat: t.tingkat || '' }; };
CC.A['tarif.list'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var ta = CC.str(p.ta) || CC.ta().aktif, bayar = {};
  CC.env.db.all('SPP_BAYAR').forEach(function (b) { bayar[b.tarif_id] = (bayar[b.tarif_id] || 0) + Number(b.nominal || 0); });
  return CC.env.db.all('TARIF').filter(function (t) { return t.ta === ta; }).map(function (t) { var o = CC.tarifPublik(t); o.terkumpul = bayar[t.id] || 0; return o; })
    .sort(function (a, b) { return (b.bulanan - a.bulanan) || a.nama.localeCompare(b.nama); });
} };
CC.A['tarif.simpan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['nama', 'nominal']);
  var db = CC.env.db, id = CC.str(p.id), ta = CC.str(p.ta) || CC.ta().aktif, nominal = Math.round(Number(String(p.nominal).replace(/[^\d]/g, '')));
  if (!(nominal > 0)) throw CC.galat('VALIDATION', 'Nominal harus lebih dari 0.', { nominal: 'Isi angka' });
  if (p.tingkat && CC.TINGKAT.indexOf(p.tingkat) < 0) throw CC.galat('VALIDATION', 'Tingkat tidak dikenal.');
  var isi = { ta: ta, nama: CC.str(p.nama), kategori: CC.str(p.kategori) || 'Lainnya', nominal: nominal, jatuh_tempo: CC.tglISO ? CC.tglISO(p.jatuh_tempo) : CC.str(p.jatuh_tempo),
    bulanan: p.bulanan === true || p.bulanan === '1' ? '1' : '0', aktif: p.aktif === false ? '0' : '1', tingkat: CC.str(p.tingkat) };
  if (db.all('TARIF').some(function (t) { return t.ta === ta && t.nama.toLowerCase() === isi.nama.toLowerCase() && t.id !== id; })) throw CC.galat('VALIDATION', 'Nama tarif sudah ada di TA ini.', { nama: 'Sudah ada' });
  if (id && db.get('TARIF', id)) db.update('TARIF', id, isi); else { id = CC.id('F'); isi.id = id; db.insert('TARIF', [isi]); }
  CC.audit(ctx, 'tarif.simpan', isi.nama + ' ' + CC.rupiah(nominal) + (isi.bulanan === '1' ? '/bulan' : ''));
  return CC.tarifPublik(db.get('TARIF', id));
} };
CC.A['tarif.hapus'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, t = db.get('TARIF', p.id); if (!t) throw CC.galat('NOT_FOUND', 'Tarif tidak ditemukan.');
  if (db.all('SPP_BAYAR').some(function (b) { return b.tarif_id === t.id; })) throw CC.galat('VALIDATION', 'Tarif ' + t.nama + ' sudah punya pembayaran. Nonaktifkan saja agar riwayat tetap utuh.');
  db.remove('TARIF', t.id); CC.audit(ctx, 'tarif.hapus', t.nama);
  return { id: t.id };
} };
/* Salin tarif dari TA lain (awal tahun ajaran baru) */
CC.A['tarif.salin'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, dari = CC.str(p.dari), ke = CC.str(p.ke) || CC.ta().aktif, ada = {}, n = 0;
  db.all('TARIF').forEach(function (t) { if (t.ta === ke) ada[t.nama.toLowerCase()] = 1; });
  var baru = db.all('TARIF').filter(function (t) { return t.ta === dari && !ada[t.nama.toLowerCase()]; }).map(function (t) {
    n++; var o = {}; CC.SKEMA.TARIF.forEach(function (k) { o[k] = t[k]; }); o.id = CC.id('F'); o.ta = ke;
    if (o.jatuh_tempo) o.jatuh_tempo = (Number(o.jatuh_tempo.slice(0, 4)) + 1) + o.jatuh_tempo.slice(4); return o;
  });
  if (baru.length) db.insert('TARIF', baru);
  CC.audit(ctx, 'tarif.salin', n + ' tarif dari ' + dari + ' ke ' + ke);
  return { jumlah: n };
} };

/* ========================================================================
   STATUS PEMBAYARAN PER SISWA
   ======================================================================== */
CC.tarifUntuk = function (ta, siswa, rombel) {
  return CC.env.db.all('TARIF').filter(function (t) { return t.ta === ta && String(t.aktif) !== '0' && (!t.tingkat || (rombel && rombel.tingkat === t.tingkat)); }).map(CC.tarifPublik);
};
CC.petaBayar = function (ta, siswaId) {          // kunci: tarif_id|bulan → total dibayar
  var o = {};
  CC.env.db.all('SPP_BAYAR').forEach(function (b) { if (b.ta === ta && (!siswaId || b.siswa_id === siswaId)) { var k = (siswaId ? '' : b.siswa_id + '|') + b.tarif_id + '|' + (b.bulan || ''); o[k] = (o[k] || 0) + Number(b.nominal || 0); } });
  return o;
};
/* Bulan yang sudah jatuh tempo dalam TA (untuk tunggakan): TA lampau = 12 bulan, TA aktif = s.d. bulan ini, TA depan = 0 */
CC.bulanJatuh = function (ta, hari) {
  var kini = String(hari).slice(0, 7);
  return CC.BULAN_TA.filter(function (b) { return CC.kunciBulan(ta, b) <= kini; });
};
CC.A['spp.siswa'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var db = CC.env.db, s = db.get('SISWA', p.siswa_id), ta = CC.str(p.ta) || CC.ta().aktif;
  if (!s) throw CC.galat('NOT_FOUND', 'Siswa tidak ditemukan.');
  var r = db.get('ROMBEL', s.rombel_id), bayar = CC.petaBayar(ta, s.id), disp = CC.petaDisp(s.id)[s.id] || [];
  var tarif = CC.tarifUntuk(ta, s, r).map(function (t) {
    if (t.bulanan) t.bulan = CC.BULAN_TA.map(function (b) { var o = CC.rincianTagihan(ta, t, b, disp, bayar[t.id + '|' + b] || 0); o.bulan = b; return o; });
    else Object.assign(t, CC.rincianTagihan(ta, t, '', disp, bayar[t.id + '|'] || 0));
    return t;
  });
  var dispensasi = db.all('DISPENSASI').filter(function (x) { return x.siswa_id === s.id && x.status === 'aktif'; }).map(CC.dispPublik).filter(function (x) { return x.berlaku; })
    .map(function (x) { return { kriteria: x.kriteria_nama, label: x.label, tarif: x.tarif.map(function (t) { return t.nama; }), sampai: x.sampai }; });
  var riwayat = db.all('TRANSAKSI').filter(function (x) { return x.siswa_id === s.id; }).slice(-30).reverse().map(CC.trxPublik);
  return { siswa: { id: s.id, nama: s.nama, nis: s.nis, nisn: s.nisn, jk: s.jk, rombel: r ? r.nama : '-', hp_ortu: s.hp_ortu || '', status: s.status || 'aktif' }, ta: ta, tarif: tarif, riwayat: riwayat, dispensasi: dispensasi };
} };
CC.trxPublik = function (x) {
  return { id: x.id, no_kuitansi: x.no_kuitansi, tanggal: x.tanggal, siswa_id: x.siswa_id, nama: x.nama, rombel: x.rombel, items: CC.json(x.items_json, []) || [], total: Number(x.total || 0),
    diterima: Number(x.diterima || 0), kembalian: Number(x.kembalian || 0), metode: x.metode, catatan: x.catatan, kasir_nama: x.kasir_nama, batal: String(x.batal) === '1', batal_alasan: x.batal_alasan || '',
    qr: CC.kodeQR(x.no_kuitansi) };
};

/* ---------- Kuitansi ber-QR (skill gas-tagihan-pembayaran) ----------
   Nomor urut tahunan KW-2026-000001. Kode QR = nomor + '.' + HMAC-SHA256(nomor, QR_SECRET) dipotong
   12 karakter. QR_SECRET hanya di Script Properties; halaman publik #kwitansi=<kode> memeriksa keaslian. */
CC.kodeQR = function (no) {
  no = String(no || ''); if (!no) return '';
  var h = CC.env.hmacQR ? CC.env.hmacQR('KW|' + no) : CC.env.hmac('KW|' + no);
  return no + '.' + String(h).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12);
};
CC.nomorKuitansi = function (tgl) {
  var th = String(tgl).slice(0, 4), awal = 'KW-' + th + '-', maks = 0;
  CC.env.db.all('TRANSAKSI').forEach(function (x) { var n = String(x.no_kuitansi || ''); if (n.indexOf(awal) === 0) maks = Math.max(maks, Number(n.slice(awal.length)) || 0); });
  return awal + ('00000' + (maks + 1)).slice(-6);
};
CC.samarNama = function (nama) {
  return String(nama || '').trim().split(/\s+/).filter(Boolean).map(function (w) { return w.charAt(0).toUpperCase() + (w.length > 1 ? '***' : ''); }).join(' ');
};
CC.A['kwitansi.verify'] = { publik: true, fn: function (ctx, p) {
  var kode = CC.str(p.kode).trim().slice(0, 80), i = kode.lastIndexOf('.');
  var sekolah = CC.sekolah();
  var dasar = { sekolah: sekolah.nama || '', logo: sekolah.logo || '' };
  if (i < 1) return Object.assign(dasar, { valid: false, alasan: 'Kode pada QR tidak lengkap.' });
  var no = kode.slice(0, i), harus = CC.kodeQR(no).slice(i + 1);
  if (!CC.samaAman(harus, kode.slice(i + 1))) return Object.assign(dasar, { valid: false, no: no, alasan: 'Tanda tangan QR tidak cocok. Kuitansi ini kemungkinan palsu atau sudah diubah.' });
  var x = CC.env.db.all('TRANSAKSI').filter(function (t) { return t.no_kuitansi === no; })[0];
  if (!x) return Object.assign(dasar, { valid: false, no: no, alasan: 'Nomor kuitansi tidak terdaftar di AKSARA.' });
  var items = CC.json(x.items_json, []) || [];
  return Object.assign(dasar, { valid: true, batal: String(x.batal) === '1', no: no, tanggal: x.tanggal, nama: CC.samarNama(x.nama), rombel: x.rombel || '',
    total: Number(x.total || 0), metode: x.metode, rincian: items.map(function (it) { return it.label || it.nama; }) });
} };

/* ========================================================================
   LOKET: BAYAR & BATAL
   ======================================================================== */
CC.A['spp.bayar'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, s = db.get('SISWA', p.siswa_id), ta = CC.str(p.ta) || CC.ta().aktif;
  if (!s) throw CC.galat('NOT_FOUND', 'Siswa tidak ditemukan.');
  var r = db.get('ROMBEL', s.rombel_id) || {}, tarif = {}, bayar = CC.petaBayar(ta, s.id), disp = CC.petaDisp(s.id)[s.id] || [];
  CC.tarifUntuk(ta, s, r).forEach(function (t) { tarif[t.id] = t; });
  var items = (p.items || []).slice(0, 40), total = 0, dipakai = {};
  if (!items.length) throw CC.galat('VALIDATION', 'Pilih minimal satu tagihan.');
  items = items.map(function (it) {
    var t = tarif[it.tarif_id]; if (!t) throw CC.galat('VALIDATION', 'Tarif tidak berlaku untuk siswa ini.');
    var bulan = t.bulanan ? Number(it.bulan) : '';
    if (t.bulanan && CC.BULAN_TA.indexOf(bulan) < 0) throw CC.galat('VALIDATION', 'Bulan tidak valid untuk ' + t.nama + '.');
    var k = t.id + '|' + bulan, pot = CC.potonganTagihan(ta, t, bulan, disp).potongan, sisa = t.nominal - pot - (bayar[k] || 0) - (dipakai[k] || 0), nom = Math.round(Number(it.nominal) || 0);
    var label = t.nama + (t.bulanan ? ' ' + CC.NAMA_BULAN[bulan] + ' ' + CC.tahunBulan(ta, bulan) : '');
    if (pot > 0 && pot >= t.nominal) throw CC.galat('VALIDATION', label + ' sudah Lunas (Bebas) lewat dispensasi. Tidak perlu dibayar.');
    if (nom <= 0) throw CC.galat('VALIDATION', 'Nominal ' + label + ' harus lebih dari 0.');
    if (nom > sisa) throw CC.galat('VALIDATION', label + ': sisa tagihan hanya ' + CC.rupiah(sisa) + '.');
    dipakai[k] = (dipakai[k] || 0) + nom; total += nom;
    var o = { tarif_id: t.id, nama: t.nama, bulan: bulan, label: label + (nom < sisa ? ' (sebagian)' : ''), nominal: nom, sisa_sesudah: sisa - nom };
    if (pot > 0) o.potongan = pot;
    return o;
  });
  var metode = ['Tunai', 'Transfer', 'QRIS'].indexOf(p.metode) >= 0 ? p.metode : 'Tunai';
  var diterima = metode === 'Tunai' ? Math.round(Number(p.diterima) || 0) : total;
  if (diterima < total) throw CC.galat('VALIDATION', 'Uang diterima kurang dari total ' + CC.rupiah(total) + '.', { diterima: 'Kurang' });
  var tgl = CC.tanggal(), no = CC.nomorKuitansi(tgl);
  var trx = { id: CC.id('T'), no_kuitansi: no, tanggal: tgl, siswa_id: s.id, nama: s.nama, rombel: r.nama || '', items_json: JSON.stringify(items), total: total, diterima: diterima,
    kembalian: diterima - total, kurang: 0, metode: metode, catatan: CC.str(p.catatan), kasir_id: ctx.user.id, kasir_nama: ctx.user.nama, batal: '0', batal_alasan: '' };
  db.insert('TRANSAKSI', [trx]);
  db.insert('SPP_BAYAR', items.map(function (it) { return { id: CC.id('B'), siswa_id: s.id, ta: ta, bulan: it.bulan, nominal: it.nominal, trx_id: trx.id, tanggal: tgl, tarif_id: it.tarif_id }; }));
  var wa = CC.antrekanWA('PEMBAYARAN_DITERIMA', [{ hp: s.hp_ortu, nama: s.nama, ref: trx.id, vars: { nama_siswa: s.nama, kelas: r.nama || '', total: CC.rupiah(total), tanggal: tgl.split('-').reverse().join('/'),
    no_kuitansi: no, rincian: items.map(function (i) { return i.label; }).join(', '), nama_sekolah: CC.sekolah().nama } }]);
  CC.audit(ctx, 'spp.bayar', no + ' ' + s.nama + ' ' + CC.rupiah(total));
  var o = CC.trxPublik(trx); o.wa = wa; return o;
} };
CC.A['spp.batal'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, x = db.get('TRANSAKSI', p.id);
  if (!x) throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
  if (String(x.batal) === '1') throw CC.galat('VALIDATION', 'Transaksi sudah dibatalkan.');
  CC.wajib(p, ['alasan']);
  db.update('TRANSAKSI', x.id, { batal: '1', batal_alasan: CC.str(p.alasan) + ' · oleh ' + ctx.user.nama + ' ' + CC.waktu() });
  db.all('SPP_BAYAR').filter(function (b) { return b.trx_id === x.id; }).forEach(function (b) { db.remove('SPP_BAYAR', b.id); });
  CC.audit(ctx, 'spp.batal', x.no_kuitansi + ' dibatalkan: ' + CC.str(p.alasan));
  return { id: x.id };
} };

/* ========================================================================
   JURNAL KAS
   ======================================================================== */
CC.A['trx.list'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var dari = CC.str(p.dari) || CC.tanggal().slice(0, 8) + '01', sampai = CC.str(p.sampai) || CC.tanggal();
  var semua = CC.env.db.all('TRANSAKSI'), awalMasuk = 0;
  var rows = semua.filter(function (x) { if (x.tanggal < dari && String(x.batal) !== '1') awalMasuk += Number(x.total || 0); return x.tanggal >= dari && x.tanggal <= sampai; }).map(CC.trxPublik)
    .sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal) || b.no_kuitansi.localeCompare(a.no_kuitansi); });
  var sah = rows.filter(function (x) { return !x.batal; }), perMetode = {}, perTarif = {};
  sah.forEach(function (x) { perMetode[x.metode] = (perMetode[x.metode] || 0) + x.total; x.items.forEach(function (i) { perTarif[i.nama] = (perTarif[i.nama] || 0) + i.nominal; }); });
  /* Pengeluaran pada rentang yang sama → buku kas: masuk, keluar, saldo */
  var awalKeluar = 0, keluar = CC.env.db.all('PENGELUARAN').filter(function (x) { if (x.tanggal < dari && String(x.batal) !== '1') awalKeluar += Number(x.jumlah || 0); return x.tanggal >= dari && x.tanggal <= sampai; }).map(CC.keluarPublik);
  var keluarSah = keluar.filter(function (x) { return !x.batal; }), total = sah.reduce(function (a, x) { return a + x.total; }, 0), totalKeluar = keluarSah.reduce(function (a, x) { return a + x.jumlah; }, 0);
  return { dari: dari, sampai: sampai, baris: rows, total: total, jumlah: sah.length, batal: rows.length - sah.length, perMetode: perMetode, perTarif: perTarif,
    keluar: keluar, totalKeluar: totalKeluar, saldoAwal: awalMasuk - awalKeluar, saldoAkhir: awalMasuk - awalKeluar + total - totalKeluar };
} };

/* ========================================================================
   PENGELUARAN (kas keluar) + KATEGORI
   Nomor bukti bulanan KLR/2026/12/0001. Salah input dibatalkan (bukan dihapus).
   ======================================================================== */
CC.KATEGORI_KELUAR_BAWAAN = ['Alat Tulis Kantor', 'Listrik, Air & Internet', 'Honor & Transport', 'Pemeliharaan Sarana', 'Konsumsi Rapat', 'Kegiatan Siswa', 'Perjalanan Dinas', 'Lainnya'];
CC.METODE_KELUAR = ['Tunai', 'Transfer'];
/* Kategori yang melibatkan guru: kolom guru '1'/'0'; kosong = tebak dari nama (honor, transport, perjalanan dinas) */
CC.KATEGORI_GURU_RE = /honor|transport|perjalanan dinas|uang saku|insentif/i;
CC.kategoriGuru = function (k) { var g = CC.str(k && k.guru); return g === '' ? CC.KATEGORI_GURU_RE.test(k && k.nama || '') : g === '1'; };
CC.MAKS_RINCIAN = 80;
CC.keluarPublik = function (x) {
  return { id: x.id, no_bukti: x.no_bukti, tanggal: x.tanggal, kategori_id: x.kategori_id, kategori: x.kategori, uraian: x.uraian, penerima: x.penerima || '', jumlah: Number(x.jumlah || 0),
    metode: x.metode || 'Tunai', catatan: x.catatan || '', kasir_nama: x.kasir_nama || '', batal: String(x.batal) === '1', batal_alasan: x.batal_alasan || '',
    rincian: (CC.json(x.rincian_json, []) || []).map(function (r) { return { nama: CC.str(r.nama), nip: CC.str(r.nip), jumlah: Number(r.jumlah || 0) }; }) };
};
CC.nomorBuktiKeluar = function (tgl) {
  var awal = 'KLR/' + String(tgl).slice(0, 4) + '/' + String(tgl).slice(5, 7) + '/', maks = 0;
  CC.env.db.all('PENGELUARAN').forEach(function (x) { var n = String(x.no_bukti || ''); if (n.indexOf(awal) === 0) maks = Math.max(maks, Number(n.slice(awal.length)) || 0); });
  return awal + ('000' + (maks + 1)).slice(-4);
};
CC.A['keluar.kategori.list'] = { roles: ['bendahara'], fn: function () {
  var pakai = {}; CC.env.db.all('PENGELUARAN').forEach(function (x) { if (String(x.batal) !== '1') { var k = pakai[x.kategori_id] = pakai[x.kategori_id] || { n: 0, jumlah: 0 }; k.n++; k.jumlah += Number(x.jumlah || 0); } });
  return CC.env.db.all('KATEGORI_KELUAR').map(function (k) { var u = pakai[k.id] || { n: 0, jumlah: 0 }; return { id: k.id, nama: k.nama, aktif: String(k.aktif) !== '0', guru: CC.kategoriGuru(k), urut: Number(k.urut || 0), dipakai: u.n, jumlah: u.jumlah }; })
    .sort(function (a, b) { return (b.aktif - a.aktif) || a.urut - b.urut || a.nama.localeCompare(b.nama); });
} };
CC.A['keluar.kategori.simpan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['nama']);
  var db = CC.env.db, id = CC.str(p.id), nama = CC.str(p.nama).slice(0, 60);
  if (db.all('KATEGORI_KELUAR').some(function (k) { return k.nama.toLowerCase() === nama.toLowerCase() && k.id !== id; })) throw CC.galat('VALIDATION', 'Kategori ' + nama + ' sudah ada.', { nama: 'Sudah ada' });
  var isi = { nama: nama, aktif: p.aktif === false || p.aktif === '0' ? '0' : '1' };
  if (p.guru !== undefined) isi.guru = p.guru === true || p.guru === '1' ? '1' : '0';
  else if (!id) isi.guru = CC.KATEGORI_GURU_RE.test(nama) ? '1' : '0';
  if (id && db.get('KATEGORI_KELUAR', id)) {
    db.update('KATEGORI_KELUAR', id, isi);
    db.all('PENGELUARAN').forEach(function (x) { if (x.kategori_id === id && x.kategori !== nama) db.update('PENGELUARAN', x.id, { kategori: nama }); });
  } else { id = CC.id('KK'); isi.id = id; isi.urut = db.all('KATEGORI_KELUAR').length; db.insert('KATEGORI_KELUAR', [isi]); }
  CC.audit(ctx, 'keluar.kategori', nama + (isi.aktif === '0' ? ' (nonaktif)' : ''));
  return { id: id };
} };
CC.A['keluar.kategori.hapus'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, k = db.get('KATEGORI_KELUAR', p.id); if (!k) throw CC.galat('NOT_FOUND', 'Kategori tidak ditemukan.');
  if (db.all('PENGELUARAN').some(function (x) { return x.kategori_id === k.id; })) throw CC.galat('VALIDATION', 'Kategori ' + k.nama + ' sudah dipakai. Nonaktifkan saja agar riwayat tetap utuh.');
  db.remove('KATEGORI_KELUAR', k.id); CC.audit(ctx, 'keluar.kategori', 'Hapus ' + k.nama);
  return { id: k.id };
} };
CC.A['keluar.kategori.bawaan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx) {
  var db = CC.env.db, ada = {}, n0 = db.all('KATEGORI_KELUAR').length;
  db.all('KATEGORI_KELUAR').forEach(function (k) { ada[k.nama.toLowerCase()] = 1; });
  var baru = CC.KATEGORI_KELUAR_BAWAAN.filter(function (n) { return !ada[n.toLowerCase()]; }).map(function (n, i) { return { id: CC.id('KK'), nama: n, aktif: '1', urut: n0 + i, guru: CC.KATEGORI_GURU_RE.test(n) ? '1' : '0' }; });
  if (baru.length) db.insert('KATEGORI_KELUAR', baru);
  CC.audit(ctx, 'keluar.kategori', baru.length + ' kategori bawaan ditambahkan');
  return { jumlah: baru.length };
} };
CC.A['keluar.list'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var dari = CC.str(p.dari) || CC.tanggal().slice(0, 8) + '01', sampai = CC.str(p.sampai) || CC.tanggal(), kat = CC.str(p.kategori_id);
  var rows = CC.env.db.all('PENGELUARAN').filter(function (x) { return x.tanggal >= dari && x.tanggal <= sampai && (!kat || x.kategori_id === kat); }).map(CC.keluarPublik)
    .sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal) || b.no_bukti.localeCompare(a.no_bukti); });
  var sah = rows.filter(function (x) { return !x.batal; }), perKategori = {};
  sah.forEach(function (x) { perKategori[x.kategori] = (perKategori[x.kategori] || 0) + x.jumlah; });
  return { dari: dari, sampai: sampai, kategori_id: kat, baris: rows, total: sah.reduce(function (a, x) { return a + x.jumlah; }, 0), jumlah: sah.length, batal: rows.length - sah.length, perKategori: perKategori };
} };
/* Nama guru/pegawai untuk dipilih di pengeluaran: akun guru, wali kelas, operator, nama wali di Rombel, pengampu, dan nama yang pernah diketik manual */
CC.A['keluar.guru.list'] = { roles: ['bendahara'], fn: function () {
  var db = CC.env.db, peta = {}, tambah = function (nama, nip, sumber) { nama = CC.str(nama); if (!nama) return; var k = nama.toLowerCase().replace(/\s+/g, ' '); if (!peta[k]) peta[k] = { nama: nama, nip: CC.str(nip), sumber: sumber }; else if (!peta[k].nip && nip) peta[k].nip = CC.str(nip); };
  db.all('USER').forEach(function (u) { if (String(u.aktif) !== '0' && ['guru', 'walikelas', 'operator'].indexOf(u.peran) >= 0) tambah(u.nama, u.nip, CC.PERAN[u.peran]); });
  db.all('ROMBEL').forEach(function (r) { tambah(r.wali_nama, r.wali_nip, 'Wali ' + r.nama); });
  db.all('PENGELUARAN').forEach(function (x) { (CC.json(x.rincian_json, []) || []).forEach(function (r) { tambah(r.nama, r.nip, 'Pernah diinput'); }); });
  return Object.keys(peta).map(function (k) { return peta[k]; }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
} };
CC.A['keluar.simpan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, k = db.get('KATEGORI_KELUAR', p.kategori_id), rincian = null;
  if (k && CC.kategoriGuru(k) && Array.isArray(p.rincian) && p.rincian.length) {
    if (p.rincian.length > CC.MAKS_RINCIAN) throw CC.galat('VALIDATION', 'Maksimal ' + CC.MAKS_RINCIAN + ' nama dalam satu bukti.');
    rincian = p.rincian.map(function (r, i) {
      var nm = CC.str(r.nama).slice(0, 80), j = Math.round(Number(String(r.jumlah).replace(/[^\d]/g, '')) || 0);
      if (!nm) throw CC.galat('VALIDATION', 'Nama baris ' + (i + 1) + ' kosong.');
      if (!(j > 0)) throw CC.galat('VALIDATION', 'Jumlah untuk ' + nm + ' harus lebih dari 0.');
      return { nama: nm, nip: CC.str(r.nip).slice(0, 30), jumlah: j };
    });
    var dobel = rincian.filter(function (r, i) { return rincian.findIndex(function (x) { return x.nama.toLowerCase() === r.nama.toLowerCase(); }) !== i; })[0];
    if (dobel) throw CC.galat('VALIDATION', 'Nama ' + dobel.nama + ' tercantum dua kali.');
    p.jumlah = rincian.reduce(function (a, r) { return a + r.jumlah; }, 0);
    p.penerima = rincian.length === 1 ? rincian[0].nama : rincian[0].nama + ' dkk. (' + rincian.length + ' orang)';
  }
  CC.wajib(p, ['tanggal', 'kategori_id', 'uraian', 'jumlah']);
  if (!k) throw CC.galat('VALIDATION', 'Pilih kategori pengeluaran.', { kategori_id: 'Pilih kategori' });
  if (String(k.aktif) === '0') throw CC.galat('VALIDATION', 'Kategori ' + k.nama + ' sedang nonaktif.', { kategori_id: 'Nonaktif' });
  var tgl = CC.tglISO(p.tanggal);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw CC.galat('VALIDATION', 'Tanggal tidak valid.', { tanggal: 'Tidak valid' });
  if (tgl > CC.tanggal()) throw CC.galat('VALIDATION', 'Tanggal pengeluaran tidak boleh di masa depan.', { tanggal: 'Masa depan' });
  var jumlah = Math.round(Number(String(p.jumlah).replace(/[^\d]/g, '')) || 0);
  if (!(jumlah > 0)) throw CC.galat('VALIDATION', 'Jumlah harus lebih dari 0.', { jumlah: 'Isi angka' });
  var x = { id: CC.id('K'), no_bukti: CC.nomorBuktiKeluar(tgl), tanggal: tgl, kategori_id: k.id, kategori: k.nama, uraian: CC.str(p.uraian).slice(0, 300), penerima: CC.str(p.penerima).slice(0, 100),
    jumlah: jumlah, metode: CC.METODE_KELUAR.indexOf(p.metode) >= 0 ? p.metode : 'Tunai', catatan: CC.str(p.catatan).slice(0, 300), kasir_id: ctx.user.id, kasir_nama: ctx.user.nama, batal: '0', batal_alasan: '', dibuat: CC.waktu(), rincian_json: rincian ? JSON.stringify(rincian) : '' };
  db.insert('PENGELUARAN', [x]);
  CC.audit(ctx, 'keluar.simpan', x.no_bukti + ' ' + k.nama + ' ' + CC.rupiah(jumlah));
  return CC.keluarPublik(x);
} };
CC.A['keluar.batal'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, x = db.get('PENGELUARAN', p.id);
  if (!x) throw CC.galat('NOT_FOUND', 'Pengeluaran tidak ditemukan.');
  if (String(x.batal) === '1') throw CC.galat('VALIDATION', 'Pengeluaran sudah dibatalkan.');
  CC.wajib(p, ['alasan']);
  db.update('PENGELUARAN', x.id, { batal: '1', batal_alasan: CC.str(p.alasan) + ' · oleh ' + ctx.user.nama + ' ' + CC.waktu() });
  CC.audit(ctx, 'keluar.batal', x.no_bukti + ' dibatalkan: ' + CC.str(p.alasan));
  return { id: x.id };
} };

/* ========================================================================
   TUNGGAKAN
   ======================================================================== */
CC.hitungTunggakan = function (ta, filterRombel) {
  var db = CC.env.db, hari = CC.tanggal(), jatuh = CC.bulanJatuh(ta, hari), bayar = CC.petaBayar(ta);
  var rombel = {}; db.all('ROMBEL').forEach(function (r) { rombel[r.id] = r; });
  var tarifAll = db.all('TARIF').filter(function (t) { return t.ta === ta && String(t.aktif) !== '0'; }).map(CC.tarifPublik);
  var out = [], disp = CC.petaDisp();
  db.all('SISWA').forEach(function (s) {
    if (!CC.siswaAktif(s) || (filterRombel && s.rombel_id !== filterRombel)) return;
    var r = rombel[s.rombel_id] || {}, item = [], total = 0, ds = disp[s.id];
    var bersih = function (t, b) { return ds ? t.nominal - CC.potonganTagihan(ta, t, b, ds).potongan : t.nominal; };
    tarifAll.forEach(function (t) {
      if (t.tingkat && t.tingkat !== r.tingkat) return;
      if (t.bulanan) jatuh.forEach(function (b) { var sisa = bersih(t, b) - (bayar[s.id + '|' + t.id + '|' + b] || 0); if (sisa > 0) { item.push({ tarif: t.nama, bulan: b, label: CC.NAMA_BULAN[b] + ' ' + CC.tahunBulan(ta, b), sisa: sisa }); total += sisa; } });
      else if (t.jatuh_tempo && t.jatuh_tempo <= hari) { var sisa = bersih(t, '') - (bayar[s.id + '|' + t.id + '|'] || 0); if (sisa > 0) { item.push({ tarif: t.nama, bulan: '', label: t.nama, sisa: sisa }); total += sisa; } }
    });
    if (total > 0) out.push({ siswa_id: s.id, nama: s.nama, nis: s.nis, jk: s.jk, rombel_id: s.rombel_id, rombel: r.nama || '-', hp_ortu: s.hp_ortu || '', item: item, total: total });
  });
  return out.sort(function (a, b) { return a.rombel.localeCompare(b.rombel, undefined, { numeric: true }) || a.nama.localeCompare(b.nama); });
};
CC.ringkasTunggakan = function (t) {
  var per = {}; t.item.forEach(function (i) { (per[i.tarif] = per[i.tarif] || []).push(i.bulan ? CC.NAMA_BULAN[i.bulan] : i.label); });
  return Object.keys(per).map(function (k) { return k + ' (' + per[k].join(', ') + ')'; }).join('; ');
};
CC.A['tunggakan.list'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var ta = CC.str(p.ta) || CC.ta().aktif, rows = CC.hitungTunggakan(ta, CC.str(p.rombel_id));
  rows.forEach(function (r) { r.ringkas = CC.ringkasTunggakan(r); r.wa = CC.hpValid(r.hp_ortu) ? CC.hp62(r.hp_ortu) : ''; });
  return { ta: ta, baris: rows, total: rows.reduce(function (a, r) { return a + r.total; }, 0) };
} };

/* ========================================================================
   NOTIFIKASI WA (pengaturan, pengingat, antrean)
   ======================================================================== */
CC.A['notif.pengaturan'] = { roles: ['bendahara'], fn: function () {
  var o = CC.notifCfg(); o.token = CC.env.rahasia('FONNTE_TOKEN'); o.variabel = {
    PEMBAYARAN_DITERIMA: ['nama_siswa', 'kelas', 'total', 'tanggal', 'no_kuitansi', 'rincian', 'nama_sekolah'],
    PENGINGAT_TUNGGAKAN: ['nama_siswa', 'kelas', 'bulan_tunggakan', 'nominal_tunggakan', 'nama_sekolah'] };
  return o;
} };
CC.A['notif.simpan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var lama = CC.notifCfg(), baru = { wa_aktif: !!p.wa_aktif, matriks: {}, template: {} };
  Object.keys(lama.matriks).forEach(function (k) { baru.matriks[k] = p.matriks ? !!p.matriks[k] : lama.matriks[k]; });
  Object.keys(lama.template).forEach(function (k) { baru.template[k] = CC.str(p.template && p.template[k]) || lama.template[k]; });
  baru.per_menit = Math.min(20, Math.max(1, Math.round(Number(p.per_menit) || lama.per_menit)));
  baru.jeda_min = Math.min(30, Math.max(2, Math.round(Number(p.jeda_min) || lama.jeda_min)));
  baru.jeda_maks = Math.min(60, Math.max(baru.jeda_min, Math.round(Number(p.jeda_maks) || lama.jeda_maks)));
  CC.setCfg('notif', baru);
  if (p.token !== undefined && String(p.token) !== '') {                   // kosong = tidak berubah, __HAPUS__ = hapus
    if (ctx.user.peran !== 'admin') throw CC.galat('FORBIDDEN', 'Hanya Administrator yang boleh mengganti token Fonnte.');
    CC.env.setRahasia('FONNTE_TOKEN', String(p.token).trim());
  }
  CC.audit(ctx, 'notif.simpan', 'WA ' + (baru.wa_aktif ? 'aktif' : 'nonaktif') + (p.token ? ' · token Fonnte diperbarui' : ''));
  var o = CC.notifCfg(); o.token = CC.env.rahasia('FONNTE_TOKEN'); return o;
} };
CC.A['notif.pengingat'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var ta = CC.str(p.ta) || CC.ta().aktif, ids = {}, n = CC.notifCfg();
  if (!n.wa_aktif) throw CC.galat('VALIDATION', 'Notifikasi WA belum diaktifkan. Buka tab Pengaturan WA.');
  if (!n.matriks.PENGINGAT_TUNGGAKAN) throw CC.galat('VALIDATION', 'Pengingat tunggakan dimatikan di Pengaturan WA.');
  (p.ids || []).forEach(function (id) { ids[id] = 1; });
  var rows = CC.hitungTunggakan(ta).filter(function (r) { return ids[r.siswa_id]; }), tanpa = rows.filter(function (r) { return !CC.hpValid(r.hp_ortu); }).map(function (r) { return r.nama; });
  var sek = CC.sekolah().nama;
  var jml = CC.antrekanWA('PENGINGAT_TUNGGAKAN', rows.map(function (r) {
    return { hp: r.hp_ortu, nama: r.nama, ref: 'TGK-' + ta, vars: { nama_siswa: r.nama, kelas: r.rombel, bulan_tunggakan: CC.ringkasTunggakan(r), nominal_tunggakan: CC.rupiah(r.total), nama_sekolah: sek } };
  }));
  CC.audit(ctx, 'notif.pengingat', jml + ' pengingat tunggakan diantrekan' + (tanpa.length ? ', ' + tanpa.length + ' tanpa nomor WA valid' : ''));
  return { antre: jml, tanpaNomor: tanpa };
} };
CC.A['notif.uji'] = { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  if (!CC.hpValid(p.hp)) throw CC.galat('VALIDATION', 'Nomor WA tidak valid. Contoh: 081234567890', { hp: 'Nomor tidak valid' });
  if (!CC.env.rahasia('FONNTE_TOKEN').ada) throw CC.galat('VALIDATION', 'Token Fonnte belum diisi.');
  CC.env.db.insert('ANTRIAN_NOTIF', [{ id: CC.id('N'), kanal: 'WA', tujuan: CC.hp62(p.hp), nama: 'Uji', pesan: 'Pesan uji dari AKSARA · ' + CC.sekolah().nama + ' · ' + CC.waktu(), event: 'UJI', ref_id: '', status: 'Antri', percobaan: 0, dibuat: CC.waktu() }]);
  CC.env.antreanBaru(1);
  return { antre: 1 };
} };
CC.A['notif.antrean'] = { roles: ['bendahara'], fn: function () {
  var rows = CC.env.db.all('ANTRIAN_NOTIF'), hit = {};
  rows.forEach(function (r) { hit[r.status] = (hit[r.status] || 0) + 1; });
  return { hitung: hit, baris: rows.slice(-150).reverse().map(function (r) { return { id: r.id, tujuan: r.tujuan, nama: r.nama, event: r.event, status: r.status, dibuat: r.dibuat, dikirim: r.dikirim, galat: r.galat || r.respon || '', pesan: r.pesan, percobaan: Number(r.percobaan || 0) }; }) };
} };
CC.A['notif.ulang'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, n = 0;
  db.all('ANTRIAN_NOTIF').forEach(function (r) { if ((p.id ? r.id === p.id : r.status === 'Gagal') && r.status === 'Gagal') { db.update('ANTRIAN_NOTIF', r.id, { status: 'Antri', percobaan: 0, galat: '' }); n++; } });
  if (n) CC.env.antreanBaru(n);
  return { jumlah: n };
} };
CC.A['notif.batal'] = { roles: ['bendahara'], tulis: true, fn: function () {
  var db = CC.env.db, n = 0;
  db.all('ANTRIAN_NOTIF').forEach(function (r) { if (r.status === 'Antri') { db.update('ANTRIAN_NOTIF', r.id, { status: 'Batal' }); n++; } });
  return { jumlah: n };
} };
/* Dipanggil diam-diam oleh peramban setelah respons membawa nq>0: kirim 1 pesan teratas (sisanya oleh pemicu 1 menit). */
CC.A['notif.kuras'] = { roles: ['*'], tulis: true, kunci: false, fn: function () { return CC.env.kurasAntrean(1); } };

/* ========================================================================
   STRUK THERMAL (skill gas-struk-resi-printer) — model kuitansi 58/80 mm
   Model berupa teks direktif ([C] [B] [LR] {{KUNCI}}); dirender di peramban.
   Server hanya menyimpan model (tab ST_TEMPLATE, 10 versi) & setelan printer.
   ======================================================================== */
CC.STRUK_JENIS = { KUITANSI: 'Kuitansi pembayaran SPP' };
CC.STRUK_BAWAAN = {
  KUITANSI: [
    '// Kuitansi Loket SPP. Baris diawali // tidak dicetak.',
    '// Direktif: [C] tengah, [R] kanan, [B] tebal, [2] besar, [LR]kiri||kanan, [-] garis, [=] garis ganda,',
    '// [BOX] sorot, [BAR] barcode, [QR] kode QR, [LOGO], [FEED] baris kosong, [CUT] potong kertas.',
    '[LOGO]',
    '[C][B]{{SEKOLAH}}',
    '[C]{{ALAMAT}}',
    '{{?TELEPON}}[C]Telp. {{TELEPON}}{{/TELEPON}}',
    '[=]',
    '[C][B]KUITANSI PEMBAYARAN',
    '[C]No. {{NOTA}}',
    '[-]',
    '[LR]Tanggal||{{TANGGAL|tgl}}',
    '[LR]Nama||{{NAMA}}',
    '[LR]Kelas||{{KELAS}}',
    '[LR]Kasir||{{KASIR}}',
    '[-]',
    '{{#ITEM}}',
    '[LR]{{NAMA}}||{{NOMINAL|rp}}',
    '{{/ITEM}}',
    '[-]',
    '[B][LR]TOTAL||{{TOTAL|rp}}',
    '[LR]Metode||{{METODE}}',
    '{{?TUNAI}}[LR]Diterima||{{DITERIMA|rp}}',
    '[LR]Kembali||{{KEMBALI|rp}}{{/TUNAI}}',
    '[FEED]',
    '[BOX]{{STATUS}}',
    '[FEED]',
    '[L]Terbilang: {{TOTAL|terbilang:rupiah}}',
    '{{?CATATAN}}[L]Catatan: {{CATATAN}}{{/CATATAN}}',
    '[-]',
    '[C]{{CATATAN_SEKOLAH}}',
    '[BAR]{{NOTA}}',
    '[C]Terima kasih',
    '[FEED]',
    '[CUT]'
  ].join('\n')
};
CC.PRINTER_BAWAAN = { kertas: '58', metode: 'pdf', rangkap: 1, logo: true, potong: true };
CC.strukAktif = function () {
  var out = {}, rows = CC.env.db.all('ST_TEMPLATE');
  Object.keys(CC.STRUK_JENIS).forEach(function (j) {
    var r = rows.filter(function (x) { return x.jenis === j; }).sort(function (a, b) { return Number(b.versi) - Number(a.versi); })[0];
    out[j] = r ? { isi: r.isi, versi: Number(r.versi), diubah: r.diubah, oleh: r.oleh } : { isi: CC.STRUK_BAWAAN[j], versi: 0, diubah: '', oleh: '' };
  });
  return out;
};
CC.printerServer = function () { var p = CC.cfg('printer', {}) || {}, o = {}; Object.keys(CC.PRINTER_BAWAAN).forEach(function (k) { o[k] = p[k] !== undefined ? p[k] : CC.PRINTER_BAWAAN[k]; }); return o; };
CC.A['struk.get'] = { roles: ['bendahara'], fn: function () {
  return { templates: CC.strukAktif(), bawaan: CC.STRUK_BAWAAN, jenis: CC.STRUK_JENIS, printer: CC.printerServer() };
} };
CC.A['struk.riwayat'] = { roles: ['admin'], fn: function (ctx, p) {
  var j = CC.STRUK_JENIS[p.jenis] ? p.jenis : 'KUITANSI';
  return CC.env.db.all('ST_TEMPLATE').filter(function (x) { return x.jenis === j; }).sort(function (a, b) { return Number(b.versi) - Number(a.versi); })
    .map(function (x) { return { id: x.id, versi: Number(x.versi), diubah: x.diubah, oleh: x.oleh, isi: x.isi }; });
} };
CC.simpanStruk_ = function (ctx, jenis, isi, ket) {
  var db = CC.env.db;
  if (!CC.STRUK_JENIS[jenis]) throw CC.galat('VALIDATION', 'Jenis model tidak dikenal.');
  isi = String(isi || '').replace(/\r\n?/g, '\n');
  if (!isi.trim()) throw CC.galat('VALIDATION', 'Model tidak boleh kosong.', { isi: 'Wajib diisi' });
  if (isi.length > 8000) throw CC.galat('VALIDATION', 'Model terlalu panjang (maks. 8.000 karakter).', { isi: 'Terlalu panjang' });
  var lama = db.all('ST_TEMPLATE').filter(function (x) { return x.jenis === jenis; }).sort(function (a, b) { return Number(b.versi) - Number(a.versi); });
  var versi = lama.length ? Number(lama[0].versi) + 1 : 1;
  db.insert('ST_TEMPLATE', [{ id: CC.id('ST'), jenis: jenis, versi: versi, isi: isi, diubah: CC.waktu(), oleh: ctx.user.nama }]);
  lama.slice(9).forEach(function (x) { db.remove('ST_TEMPLATE', x.id); });       // simpan 10 versi terakhir
  CC.audit(ctx, 'struk.simpan', 'Model ' + jenis + ' versi ' + versi + (ket ? ' (' + ket + ')' : ''));
  return CC.strukAktif();
};
CC.A['struk.simpan'] = { roles: ['admin'], tulis: true, fn: function (ctx, p) { return CC.simpanStruk_(ctx, p.jenis || 'KUITANSI', p.isi); } };
CC.A['struk.reset'] = { roles: ['admin'], tulis: true, fn: function (ctx, p) { var j = p.jenis || 'KUITANSI'; return CC.simpanStruk_(ctx, j, CC.STRUK_BAWAAN[j], 'kembali ke bawaan'); } };
CC.A['struk.pulihkan'] = { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  var r = CC.env.db.get('ST_TEMPLATE', p.id); if (!r) throw CC.galat('NOT_FOUND', 'Versi tidak ditemukan.');
  return CC.simpanStruk_(ctx, r.jenis, r.isi, 'dipulihkan dari versi ' + r.versi);
} };
CC.A['printer.simpan'] = { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  var o = {};
  o.kertas = p.kertas === '80' ? '80' : '58';
  o.metode = p.metode === 'a5' ? 'pdf' : ['pdf', 'dialog', 'bluetooth', 'rawbt'].indexOf(p.metode) >= 0 ? p.metode : 'pdf';
  o.rangkap = Math.min(3, Math.max(1, Math.round(Number(p.rangkap) || 1)));
  o.logo = p.logo !== false; o.potong = p.potong !== false;
  CC.setCfg('printer', o);
  CC.audit(ctx, 'printer.simpan', 'Setelan printer bawaan: ' + o.kertas + ' mm, ' + o.metode);
  return CC.printerServer();
} };

/* ========================================================================
   DISPENSASI & BEASISWA (v2.5)
   - KRITERIA_DISP : master kriteria (persen s.d. 100% atau nominal tetap).
   - DISPENSASI    : penetapan penerima. Jenis potongan (tipe & nilai) DISALIN dari
                     kriteria saat ditetapkan, sehingga laporan lama tidak berubah
                     walaupun kriteria diedit kemudian.
   - Potongan berlaku untuk tarif yang dicentang (dicocokkan lewat id ATAU nama,
     agar tetap berlaku setelah tarif disalin ke TA baru) selama masa berlaku.
   - Tagihan yang terpotong 100% berstatus "Lunas (Bebas)" tanpa transaksi kas.
   - Kriteria "satu keluarga" (saudara kandung): maks. 1 siswa AKTIF per keluarga
     (No. KK; bila kosong: nama ayah + nama ibu).
   ======================================================================== */
CC.JENIS_DISP = { akademik: 'Beasiswa Akademik', non_akademik: 'Beasiswa Non-Akademik', yatim: 'Anak Yatim/Piatu', saudara: 'Saudara Kandung', lainnya: 'Lainnya' };
CC.KRITERIA_DISP_BAWAAN = [
  ['Beasiswa Prestasi Akademik', 'akademik', 'persen', 50, 0, 'Peringkat 1–3 paralel atau juara olimpiade sains.'],
  ['Beasiswa Prestasi Non-Akademik', 'non_akademik', 'persen', 25, 0, 'Juara lomba olahraga, seni, atau kegiatan lain tingkat kabupaten ke atas.'],
  ['Anak Yatim/Piatu', 'yatim', 'persen', 100, 0, 'Bebas penuh. Lampirkan surat keterangan kematian orang tua.'],
  ['Saudara Kandung', 'saudara', 'persen', 50, 1, 'Untuk adik bila kakak bersekolah di sini. Maksimal 1 siswa aktif per keluarga.']
];
CC.kriteriaBawaan = function () {
  return CC.KRITERIA_DISP_BAWAAN.map(function (k, i) { return { id: CC.id('KD'), nama: k[0], jenis: k[1], tipe: k[2], nilai: k[3], satu_keluarga: k[4] ? '1' : '0', keterangan: k[5], aktif: '1', urut: i }; });
};
CC.kriteriaPublik = function (k) {
  return { id: k.id, nama: k.nama, jenis: k.jenis || 'lainnya', jenis_nama: CC.JENIS_DISP[k.jenis] || 'Lainnya', tipe: k.tipe === 'nominal' ? 'nominal' : 'persen', nilai: Number(k.nilai || 0),
    satu_keluarga: String(k.satu_keluarga) === '1', keterangan: k.keterangan || '', aktif: String(k.aktif) !== '0', urut: Number(k.urut || 0) };
};
CC.labelPotongan = function (tipe, nilai) { nilai = Number(nilai || 0); return tipe === 'nominal' ? CC.rupiah(nilai) : (nilai >= 100 ? 'Bebas 100%' : nilai + '%'); };
CC.normNama = function (v) { return CC.str(v).toLowerCase().replace(/[^a-z]/g, ''); };
/* Kunci keluarga: No. KK (≥ 10 digit) → "KK:…"; bila kosong, nama ayah + nama ibu → "OT:…"; tidak bisa → '' */
CC.kunciKeluarga = function (s) {
  if (!s) return '';
  var kk = CC.str(s.no_kk).replace(/\D/g, '');
  if (kk.length >= 10 && !/^0+$/.test(kk)) return 'KK:' + kk;
  var a = CC.normNama(s.nama_ayah), b = CC.normNama(s.nama_ibu);
  return a && b ? 'OT:' + a + '|' + b : '';
};
CC.dispPublik = function (x) {
  var hari = CC.tanggal();
  var berlaku = x.status === 'aktif' && (!x.sampai || x.sampai >= hari) && (!x.mulai || x.mulai <= hari);
  return { id: x.id, siswa_id: x.siswa_id, siswa_nama: x.siswa_nama, kriteria_id: x.kriteria_id, kriteria_nama: x.kriteria_nama, jenis: x.jenis, tipe: x.tipe === 'nominal' ? 'nominal' : 'persen',
    nilai: Number(x.nilai || 0), label: CC.labelPotongan(x.tipe, x.nilai), satu_keluarga: String(x.satu_keluarga) === '1', tarif: CC.json(x.tarif_json, []) || [], mulai: x.mulai || '', sampai: x.sampai || '',
    no_sk: x.no_sk || '', lampiran: x.lampiran || '', catatan: x.catatan || '', status: x.status || 'aktif', berlaku: berlaku, keluarga: x.keluarga || '', dibuat: x.dibuat || '', oleh: x.oleh || '',
    diubah: x.diubah || '', akhir_alasan: x.akhir_alasan || '', pindah_dari: x.pindah_dari || '' };
};
/* Dispensasi yang ikut dihitung (bukan "batal"), dikelompokkan per siswa */
CC.petaDisp = function (siswaId) {
  var o = {};
  CC.env.db.all('DISPENSASI').forEach(function (x) {
    if (x.status === 'batal' || (siswaId && x.siswa_id !== siswaId)) return;
    (o[x.siswa_id] = o[x.siswa_id] || []).push({ id: x.id, nama: x.kriteria_nama, tipe: x.tipe, nilai: Number(x.nilai || 0), mulai: x.mulai || '', sampai: x.sampai || '',
      tarif: (CC.json(x.tarif_json, []) || []).map(function (t) { return { id: t.id, nama: CC.str(t.nama).toLowerCase() }; }) });
  });
  return o;
};
CC.batasTA = function (ta) { var a = String(ta).split('/'); return { awal: a[0] + '-07-01', akhir: a[1] + '-06-30' }; };
/* Potongan untuk satu tagihan: tarif t (publik), bulan (angka/''), daftar dispensasi siswa → {potongan, disp} (ambil yang terbesar, tidak ditumpuk) */
CC.potonganTagihan = function (ta, t, bulan, daftar) {
  var hasil = { potongan: 0, disp: null };
  if (!daftar || !daftar.length) return hasil;
  var kunci = bulan ? CC.kunciBulan(ta, bulan) : '', ba = CC.batasTA(ta), nm = String(t.nama).toLowerCase();
  daftar.forEach(function (d) {
    if (!d.tarif.some(function (x) { return x.id === t.id || (x.nama && x.nama === nm); })) return;
    if (bulan) { if ((d.mulai && d.mulai.slice(0, 7) > kunci) || (d.sampai && d.sampai.slice(0, 7) < kunci)) return; }
    else {
      if ((d.mulai && d.mulai > ba.akhir) || (d.sampai && d.sampai < ba.awal)) return;
      if (t.jatuh_tempo && ((d.mulai && d.mulai > t.jatuh_tempo) || (d.sampai && d.sampai < t.jatuh_tempo))) return;
    }
    var p = d.tipe === 'nominal' ? Math.min(t.nominal, d.nilai) : Math.round(t.nominal * Math.min(100, d.nilai) / 100);
    if (p > hasil.potongan) hasil = { potongan: p, disp: d };
  });
  return hasil;
};
/* Rincian satu tagihan setelah potongan */
CC.rincianTagihan = function (ta, t, bulan, daftar, dibayar) {
  var pt = CC.potonganTagihan(ta, t, bulan, daftar), tagihan = Math.max(0, t.nominal - pt.potongan);
  return { potongan: pt.potongan, tagihan: tagihan, dibayar: dibayar, sisa: Math.max(0, tagihan - dibayar), bebas: pt.potongan > 0 && tagihan === 0, dispensasi: pt.disp ? pt.disp.nama : '' };
};

/* ---------- Kriteria ---------- */
CC.A['disp.kriteria.list'] = { roles: ['bendahara'], fn: function () {
  var pakai = {}; CC.env.db.all('DISPENSASI').forEach(function (x) { if (x.status !== 'batal') pakai[x.kriteria_id] = (pakai[x.kriteria_id] || 0) + 1; });
  return CC.env.db.all('KRITERIA_DISP').map(function (k) { var o = CC.kriteriaPublik(k); o.dipakai = pakai[k.id] || 0; return o; })
    .sort(function (a, b) { return (b.aktif - a.aktif) || a.urut - b.urut || a.nama.localeCompare(b.nama); });
} };
CC.A['disp.kriteria.simpan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['nama', 'nilai']);
  var db = CC.env.db, id = CC.str(p.id), nama = CC.str(p.nama).slice(0, 80), tipe = p.tipe === 'nominal' ? 'nominal' : 'persen';
  var nilai = tipe === 'nominal' ? Math.round(Number(String(p.nilai).replace(/[^\d]/g, '')) || 0) : Number(String(p.nilai).replace(',', '.'));
  if (!(nilai > 0)) throw CC.galat('VALIDATION', 'Besar potongan harus lebih dari 0.', { nilai: 'Isi angka' });
  if (tipe === 'persen' && nilai > 100) throw CC.galat('VALIDATION', 'Potongan persen maksimal 100%.', { nilai: 'Maks. 100' });
  if (db.all('KRITERIA_DISP').some(function (k) { return k.nama.toLowerCase() === nama.toLowerCase() && k.id !== id; })) throw CC.galat('VALIDATION', 'Kriteria ' + nama + ' sudah ada.', { nama: 'Sudah ada' });
  var jenis = CC.JENIS_DISP[p.jenis] ? p.jenis : 'lainnya';
  var isi = { nama: nama, jenis: jenis, tipe: tipe, nilai: tipe === 'persen' ? Math.round(nilai * 100) / 100 : nilai, satu_keluarga: p.satu_keluarga === true || p.satu_keluarga === '1' || (p.satu_keluarga === undefined && jenis === 'saudara') ? '1' : '0',
    keterangan: CC.str(p.keterangan).slice(0, 300), aktif: p.aktif === false || p.aktif === '0' ? '0' : '1' };
  if (id && db.get('KRITERIA_DISP', id)) db.update('KRITERIA_DISP', id, isi);
  else { id = CC.id('KD'); isi.id = id; isi.urut = db.all('KRITERIA_DISP').length; db.insert('KRITERIA_DISP', [isi]); }
  CC.audit(ctx, 'disp.kriteria', nama + ' · ' + CC.labelPotongan(tipe, isi.nilai) + (isi.aktif === '0' ? ' (nonaktif)' : ''));
  return CC.kriteriaPublik(db.get('KRITERIA_DISP', id));
} };
CC.A['disp.kriteria.hapus'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, k = db.get('KRITERIA_DISP', p.id); if (!k) throw CC.galat('NOT_FOUND', 'Kriteria tidak ditemukan.');
  if (db.all('DISPENSASI').some(function (x) { return x.kriteria_id === k.id; })) throw CC.galat('VALIDATION', 'Kriteria ' + k.nama + ' sudah dipakai penerima. Nonaktifkan saja agar riwayat tetap utuh.');
  db.remove('KRITERIA_DISP', k.id); CC.audit(ctx, 'disp.kriteria', 'Hapus ' + k.nama);
  return { id: k.id };
} };
CC.A['disp.kriteria.bawaan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx) {
  var db = CC.env.db, ada = {}, n0 = db.all('KRITERIA_DISP').length;
  db.all('KRITERIA_DISP').forEach(function (k) { ada[k.nama.toLowerCase()] = 1; });
  var baru = CC.kriteriaBawaan().filter(function (k) { return !ada[k.nama.toLowerCase()]; });
  baru.forEach(function (k, i) { k.urut = n0 + i; });
  if (baru.length) db.insert('KRITERIA_DISP', baru);
  CC.audit(ctx, 'disp.kriteria', baru.length + ' kriteria bawaan ditambahkan');
  return { jumlah: baru.length };
} };

/* ---------- Penerima ---------- */
CC.A['disp.list'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var db = CC.env.db, siswa = {}, rombel = {};
  db.all('ROMBEL').forEach(function (r) { rombel[r.id] = r.nama; });
  db.all('SISWA').forEach(function (s) { siswa[s.id] = s; });
  var status = CC.str(p.status) || 'semua';
  return db.all('DISPENSASI').map(function (x) {
    var o = CC.dispPublik(x), s = siswa[x.siswa_id] || {};
    o.nis = s.nis || ''; o.rombel = rombel[s.rombel_id] || '-'; o.status_siswa = s.status || 'aktif'; o.no_kk = s.no_kk || '';
    return o;
  }).filter(function (o) { return status === 'semua' || (status === 'berlaku' ? o.berlaku : o.status === status); })
    .sort(function (a, b) { return (b.berlaku - a.berlaku) || String(b.dibuat).localeCompare(String(a.dibuat)); });
} };
/* Cek keluarga sebelum menetapkan: saudara terdaftar & pemegang hak "satu keluarga" */
CC.cekKeluargaDisp = function (siswaId, kecualiId) {
  var db = CC.env.db, s = db.get('SISWA', siswaId); if (!s) throw CC.galat('NOT_FOUND', 'Siswa tidak ditemukan.');
  var kunci = CC.kunciKeluarga(s), rombel = {}; db.all('ROMBEL').forEach(function (r) { rombel[r.id] = r.nama; });
  var saudara = kunci ? db.all('SISWA').filter(function (x) { return x.id !== s.id && CC.kunciKeluarga(x) === kunci; }) : [];
  var ids = {}; saudara.forEach(function (x) { ids[x.id] = x; }); ids[s.id] = s;
  var hari = CC.tanggal(), pemegang = [];
  db.all('DISPENSASI').forEach(function (x) {
    if (x.id === kecualiId || x.status !== 'aktif' || String(x.satu_keluarga) !== '1' || (x.sampai && x.sampai < hari)) return;
    var ss = ids[x.siswa_id] || (kunci && x.keluarga === kunci ? db.get('SISWA', x.siswa_id) : null); if (!ss) return;
    pemegang.push({ id: x.id, siswa_id: ss.id, nama: ss.nama, rombel: rombel[ss.rombel_id] || '-', status_siswa: ss.status || 'aktif', aktif: CC.siswaAktif(ss), kriteria: x.kriteria_nama, sendiri: ss.id === s.id });
  });
  return { siswa: { id: s.id, nama: s.nama, no_kk: s.no_kk || '', nama_ayah: s.nama_ayah || '', nama_ibu: s.nama_ibu || '', rombel: rombel[s.rombel_id] || '-' }, kunci: kunci,
    dasar: kunci.indexOf('KK:') === 0 ? 'No. KK' : kunci ? 'nama ayah & ibu' : '',
    saudara: saudara.map(function (x) { return { id: x.id, nama: x.nama, rombel: rombel[x.rombel_id] || '-', status: x.status || 'aktif' }; }), pemegang: pemegang };
};
CC.A['disp.cek'] = { roles: ['bendahara'], fn: function (ctx, p) { return CC.cekKeluargaDisp(CC.str(p.siswa_id), CC.str(p.id)); } };
CC.A['disp.simpan'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['siswa_id', 'kriteria_id', 'mulai']);
  var db = CC.env.db, id = CC.str(p.id), lama = id ? db.get('DISPENSASI', id) : null;
  if (id && !lama) throw CC.galat('NOT_FOUND', 'Data dispensasi tidak ditemukan.');
  if (lama && lama.status !== 'aktif') throw CC.galat('VALIDATION', 'Dispensasi yang sudah berakhir atau dibatalkan tidak bisa diubah. Buat penetapan baru.');
  var s = db.get('SISWA', p.siswa_id); if (!s) throw CC.galat('VALIDATION', 'Siswa tidak ditemukan.', { siswa_id: 'Pilih siswa' });
  if (!CC.siswaAktif(s)) throw CC.galat('VALIDATION', s.nama + ' bukan siswa aktif.');
  var k = db.get('KRITERIA_DISP', p.kriteria_id); if (!k) throw CC.galat('VALIDATION', 'Pilih kriteria keringanan.', { kriteria_id: 'Pilih kriteria' });
  if (String(k.aktif) === '0' && !(lama && lama.kriteria_id === k.id)) throw CC.galat('VALIDATION', 'Kriteria ' + k.nama + ' sedang nonaktif.');
  var tarifIds = (p.tarif_ids || []).slice(0, 30), semuaTarif = {}; db.all('TARIF').forEach(function (t) { semuaTarif[t.id] = t; });
  var tarif = [], namaAda = {};
  tarifIds.forEach(function (tid) { var t = semuaTarif[tid]; if (t && !namaAda[t.nama.toLowerCase()]) { namaAda[t.nama.toLowerCase()] = 1; tarif.push({ id: t.id, nama: t.nama }); } });
  if (!tarif.length) throw CC.galat('VALIDATION', 'Centang minimal satu jenis tagihan yang diberi keringanan.', { tarif_ids: 'Pilih tagihan' });
  var mulai = CC.tglISO(p.mulai), sampai = CC.tglISO(p.sampai);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(mulai)) throw CC.galat('VALIDATION', 'Tanggal mulai tidak valid.', { mulai: 'Tidak valid' });
  if (sampai && !/^\d{4}-\d{2}-\d{2}$/.test(sampai)) throw CC.galat('VALIDATION', 'Tanggal selesai tidak valid.', { sampai: 'Tidak valid' });
  if (sampai && sampai < mulai) throw CC.galat('VALIDATION', 'Tanggal selesai tidak boleh sebelum tanggal mulai.', { sampai: 'Sebelum mulai' });
  var lampiran = CC.str(p.lampiran).slice(0, 500);
  if (lampiran && !/^https?:\/\//i.test(lampiran)) throw CC.galat('VALIDATION', 'Lampiran SK harus berupa tautan (https://…), misalnya tautan Google Drive.', { lampiran: 'Awali dengan https://' });
  var satuKel = String(k.satu_keluarga) === '1', kunci = CC.kunciKeluarga(s), pindahDari = null;
  /* Tidak boleh dobel kriteria yang sama untuk siswa yang sama pada masa yang beririsan */
  db.all('DISPENSASI').forEach(function (x) {
    if (x.id === id || x.siswa_id !== s.id || x.kriteria_id !== k.id || x.status !== 'aktif') return;
    if ((!x.sampai || x.sampai >= mulai) && (!sampai || !x.mulai || x.mulai <= sampai)) throw CC.galat('VALIDATION', s.nama + ' sudah menerima ' + k.nama + ' pada masa yang sama. Ubah data yang ada saja.');
  });
  if (satuKel) {
    if (!kunci) throw CC.galat('VALIDATION', 'No. KK dan nama orang tua ' + s.nama + ' kosong, jadi aturan "satu keluarga" tidak bisa diperiksa. Lengkapi No. KK di Buku Induk dulu.', { siswa_id: 'Lengkapi No. KK' });
    var cek = CC.cekKeluargaDisp(s.id, id), lain = cek.pemegang.filter(function (x) { return !x.sendiri; }), aktif = lain.filter(function (x) { return x.aktif; });
    if (aktif.length) throw CC.galat('VALIDATION', 'Keringanan saudara kandung sudah diterima ' + aktif[0].nama + ' (' + aktif[0].rombel + ') yang masih aktif. Maksimal 1 siswa aktif per keluarga.');
    if (lain.length) {
      if (!p.pindah_hak) throw CC.galat('VALIDATION', 'Hak keringanan keluarga ini masih tercatat pada ' + lain[0].nama + ' (status ' + (CC.STATUS_SISWA[lain[0].status_siswa] || lain[0].status_siswa) + '). Pilih "Pindahkan hak" untuk memindahkannya ke ' + s.nama + '.');
      pindahDari = lain[0];
    }
  }
  var isi = { siswa_id: s.id, siswa_nama: s.nama, kriteria_id: k.id, kriteria_nama: k.nama, jenis: k.jenis || 'lainnya', tipe: k.tipe === 'nominal' ? 'nominal' : 'persen', nilai: Number(k.nilai || 0),
    satu_keluarga: satuKel ? '1' : '0', tarif_json: JSON.stringify(tarif), mulai: mulai, sampai: sampai, no_sk: CC.str(p.no_sk).slice(0, 100), lampiran: lampiran,
    catatan: CC.str(p.catatan).slice(0, 500), keluarga: kunci, diubah: CC.waktu() };
  if (lama) {
    if (lama.kriteria_id === k.id && !p.perbarui_potongan) { isi.tipe = lama.tipe; isi.nilai = lama.nilai; }     // potongan lama tetap (snapshot)
    db.update('DISPENSASI', id, isi);
  } else {
    id = CC.id('DS'); isi.id = id; isi.status = 'aktif'; isi.dibuat = CC.waktu(); isi.oleh = ctx.user.nama;
    if (pindahDari) {
      var x0 = db.get('DISPENSASI', pindahDari.id), akhir = mulai > (x0.mulai || '') ? CC.tanggal(new Date(new Date(mulai + 'T00:00:00').getTime() - 864e5)) : mulai;
      db.update('DISPENSASI', x0.id, { status: 'dipindah', sampai: x0.sampai && x0.sampai < akhir ? x0.sampai : akhir, akhir_alasan: 'Hak dipindahkan ke ' + s.nama + ' · ' + CC.waktu() + ' · oleh ' + ctx.user.nama, diubah: CC.waktu() });
      isi.pindah_dari = x0.id;
      CC.audit(ctx, 'disp.pindah', 'Hak ' + k.nama + ' dipindahkan dari ' + pindahDari.nama + ' ke ' + s.nama);
    }
    db.insert('DISPENSASI', [isi]);
  }
  CC.audit(ctx, 'disp.simpan', (lama ? 'Ubah ' : 'Tetapkan ') + k.nama + ' (' + CC.labelPotongan(isi.tipe, isi.nilai) + ') untuk ' + s.nama + ': ' + tarif.map(function (t) { return t.nama; }).join(', '));
  return CC.dispPublik(db.get('DISPENSASI', id));
} };
/* Akhiri (siswa tidak lagi berhak) → masa berlaku ditutup per tanggal; potongan bulan sebelumnya tetap */
CC.A['disp.akhiri'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['alasan']);
  var db = CC.env.db, x = db.get('DISPENSASI', p.id); if (!x) throw CC.galat('NOT_FOUND', 'Data dispensasi tidak ditemukan.');
  if (x.status !== 'aktif') throw CC.galat('VALIDATION', 'Dispensasi ini sudah tidak aktif.');
  var tgl = CC.tglISO(p.tanggal) || CC.tanggal();
  if (x.mulai && tgl < x.mulai) tgl = x.mulai;
  db.update('DISPENSASI', x.id, { status: 'selesai', sampai: x.sampai && x.sampai < tgl ? x.sampai : tgl, akhir_alasan: CC.str(p.alasan).slice(0, 200) + ' · ' + CC.waktu() + ' · oleh ' + ctx.user.nama, diubah: CC.waktu() });
  CC.audit(ctx, 'disp.akhiri', x.kriteria_nama + ' ' + x.siswa_nama + ' berakhir ' + tgl + ': ' + CC.str(p.alasan));
  return { id: x.id };
} };
/* Batal = salah input; tidak dihitung sama sekali (riwayat tetap tersimpan) */
CC.A['disp.batal'] = { roles: ['bendahara'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['alasan']);
  var db = CC.env.db, x = db.get('DISPENSASI', p.id); if (!x) throw CC.galat('NOT_FOUND', 'Data dispensasi tidak ditemukan.');
  if (x.status === 'batal') throw CC.galat('VALIDATION', 'Sudah dibatalkan.');
  db.update('DISPENSASI', x.id, { status: 'batal', akhir_alasan: 'Dibatalkan: ' + CC.str(p.alasan).slice(0, 200) + ' · ' + CC.waktu() + ' · oleh ' + ctx.user.nama, diubah: CC.waktu() });
  CC.audit(ctx, 'disp.batal', x.kriteria_nama + ' ' + x.siswa_nama + ' dibatalkan: ' + CC.str(p.alasan));
  return { id: x.id };
} };
/* Rekapitulasi per TA: penerima & nilai yang dibebaskan per kriteria (setahun & s.d. bulan ini) */
CC.A['disp.rekap'] = { roles: ['bendahara'], fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif, hari = CC.tanggal(), jatuh = CC.bulanJatuh(ta, hari), ba = CC.batasTA(ta);
  var rombel = {}; db.all('ROMBEL').forEach(function (r) { rombel[r.id] = r; });
  var tarifTA = db.all('TARIF').filter(function (t) { return t.ta === ta && String(t.aktif) !== '0'; }).map(CC.tarifPublik);
  var perKriteria = {}, baris = [];
  db.all('DISPENSASI').forEach(function (x) {
    if (x.status === 'batal' || (x.mulai && x.mulai > ba.akhir) || (x.sampai && x.sampai < ba.awal)) return;
    var s = db.get('SISWA', x.siswa_id) || {}, r = rombel[s.rombel_id] || {}, d = CC.petaDisp(x.siswa_id)[x.siswa_id].filter(function (y) { return y.id === x.id; });
    var setahun = 0, berjalan = 0, rincian = {};
    tarifTA.forEach(function (t) {
      if (t.tingkat && t.tingkat !== r.tingkat) return;
      if (t.bulanan) CC.BULAN_TA.forEach(function (b) { var pt = CC.potonganTagihan(ta, t, b, d).potongan; if (pt) { setahun += pt; rincian[t.nama] = (rincian[t.nama] || 0) + pt; if (jatuh.indexOf(b) >= 0) berjalan += pt; } });
      else { var pt = CC.potonganTagihan(ta, t, '', d).potongan; if (pt) { setahun += pt; rincian[t.nama] = (rincian[t.nama] || 0) + pt; if (!t.jatuh_tempo || t.jatuh_tempo <= hari) berjalan += pt; } }
    });
    if (s.id && !CC.siswaAktif(s)) setahun = berjalan;                  // siswa sudah pindah/lulus: tidak ada tagihan ke depan
    var o = CC.dispPublik(x); o.rombel = r.nama || '-'; o.nis = s.nis || ''; o.setahun = setahun; o.berjalan = berjalan; o.rincian = rincian; o.status_siswa = s.status || 'aktif';
    baris.push(o);
    var k = perKriteria[x.kriteria_nama] = perKriteria[x.kriteria_nama] || { kriteria: x.kriteria_nama, siswa: {}, penerima: 0, setahun: 0, berjalan: 0 };
    if (!k.siswa[x.siswa_id]) { k.siswa[x.siswa_id] = 1; k.penerima++; }
    k.setahun += setahun; k.berjalan += berjalan;
  });
  var kriteria = Object.keys(perKriteria).map(function (n) { var k = perKriteria[n]; delete k.siswa; return k; }).sort(function (a, b) { return b.setahun - a.setahun; });
  baris.sort(function (a, b) { return a.kriteria_nama.localeCompare(b.kriteria_nama) || String(a.rombel).localeCompare(String(b.rombel), undefined, { numeric: true }) || a.siswa_nama.localeCompare(b.siswa_nama); });
  var unik = {}; baris.forEach(function (b) { unik[b.siswa_id] = 1; });
  return { ta: ta, kriteria: kriteria, baris: baris, penerima: Object.keys(unik).length,
    setahun: kriteria.reduce(function (a, k) { return a + k.setahun; }, 0), berjalan: kriteria.reduce(function (a, k) { return a + k.berjalan; }, 0) };
} };
