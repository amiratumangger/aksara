/* ==========================================================================
   AKSARA — Logika Rapor (PRD Raporin, terintegrasi dengan siswa, rombel & akun AKSARA)
   Dipakai server (backend/Logika_Rapor.gs, disalin build.sh) dan mode demo.
   Rumus:
     SLM = (bobot_s·S + bobot_tgs·TGS) / bobot terisi        (kosong ≠ nol)
     NS  = rata-rata SLM yang terisi
     NA  = (bobot_ns·NS + bobot_asts·ASTS + bobot_asas·ASAS) / bobot terisi
     Predikat: ≥ batas_sm sangat mampu, ≥ batas_m mampu, ≥ batas_cm cukup mampu, selain itu perlu bimbingan.
   Nilai per (pengampu, siswa) disimpan satu baris (slm_json) agar tab tetap kecil & cepat di-cache.
   NA juga ditulis ke NILAI.nilai_json[mapel] sehingga Buku Induk memakai sumber yang sama.
   ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};

CC.RAPOR_BAWAAN = {
  semester: '1', bobot_s: 60, bobot_tgs: 40, bobot_ns: 2, bobot_asts: 1, bobot_asas: 1, kkm: 75,
  batas_sm: 90, batas_m: 80, batas_cm: 75,
  label_sm: 'Sangat mampu', label_m: 'Mampu', label_cm: 'Cukup mampu', label_pb: 'Perlu bimbingan',
  batas_input: '', tanggal_rapor: '', slm_bawaan: 4, kokurikuler: '0'
};
CC.raporCfg = function () {
  var c = CC.cfg('rapor', {}) || {}, o = {};
  Object.keys(CC.RAPOR_BAWAAN).forEach(function (k) { o[k] = c[k] !== undefined && c[k] !== '' ? c[k] : CC.RAPOR_BAWAAN[k]; });
  ['bobot_s', 'bobot_tgs', 'bobot_ns', 'bobot_asts', 'bobot_asas', 'kkm', 'batas_sm', 'batas_m', 'batas_cm', 'slm_bawaan'].forEach(function (k) { o[k] = Number(o[k]); });
  o.semester = String(o.semester) === '2' ? '2' : '1';
  o.kokurikuler = String(o.kokurikuler) === '1' ? '1' : '0';
  if (c.batas_input === '') o.batas_input = '';
  if (c.tanggal_rapor === '') o.tanggal_rapor = '';
  return o;
};

/* ---------- Rumus murni ---------- */
CC.bulat2 = function (x) { return Math.round(x * 100) / 100; };
/* '' / null → null; "87,5" → 87.5; di luar 0–100 atau bukan angka → NaN */
CC.angkaNilai = function (v) {
  if (v === null || v === undefined) return null;
  var s = String(v).trim().replace(',', '.');
  if (s === '') return null;
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  var x = Number(s);
  return x < 0 || x > 100 ? NaN : x;
};
CC.rataBerbobot = function (pasangan) {        // [[nilai, bobot], …] — nilai null dilewati
  var jum = 0, bobot = 0;
  pasangan.forEach(function (p) { if (p[0] !== null && p[0] !== undefined && !isNaN(p[0]) && Number(p[1]) > 0) { jum += p[0] * Number(p[1]); bobot += Number(p[1]); } });
  return bobot ? CC.bulat2(jum / bobot) : null;
};
CC.hitungSLM = function (s, tgs, cfg) { return CC.rataBerbobot([[s, cfg.bobot_s], [tgs, cfg.bobot_tgs]]); };
CC.hitungNS = function (slm) {
  var isi = slm.filter(function (x) { return x !== null && x !== undefined; });
  return isi.length ? CC.bulat2(isi.reduce(function (a, b) { return a + b; }, 0) / isi.length) : null;
};
CC.hitungNA = function (ns, asts, asas, cfg) { return CC.rataBerbobot([[ns, cfg.bobot_ns], [asts, cfg.bobot_asts], [asas, cfg.bobot_asas]]); };
CC.predikat = function (na, cfg) {
  if (na === null || na === undefined || na === '') return '';
  na = Number(na);
  return na >= cfg.batas_sm ? cfg.label_sm : na >= cfg.batas_m ? cfg.label_m : na >= cfg.batas_cm ? cfg.label_cm : cfg.label_pb;
};
/* baris: { slm:[{s,tgs}], asts, asas } (sudah angka/null) → hasil lengkap */
CC.hitungBaris = function (b, cfg) {
  var slm = (b.slm || []).map(function (x) { return CC.hitungSLM(x.s, x.tgs, cfg); });
  var ns = CC.hitungNS(slm), na = CC.hitungNA(ns, b.asts, b.asas, cfg);
  return { slm: slm, ns: ns, na: na, predikat: CC.predikat(na, cfg), tuntas: na === null ? null : na >= cfg.kkm };
};
/* Peringkat kompetisi: nilai sama → peringkat sama, berikutnya melompat (1, 1, 3). null tidak diberi peringkat. */
CC.peringkat = function (daftar) {      // [{id, nilai}] → {id: peringkat}
  var urut = daftar.filter(function (x) { return x.nilai !== null && x.nilai !== undefined; }).sort(function (a, b) { return b.nilai - a.nilai; }), out = {};
  urut.forEach(function (x, i) { out[x.id] = i > 0 && CC.bulat2(urut[i - 1].nilai) === CC.bulat2(x.nilai) ? out[urut[i - 1].id] : i + 1; });
  return out;
};

/* ---------- Katrol nilai (nilai murni tidak pernah ditimpa; katrol diterapkan saat nilai dipakai) ----------
   murni : apa adanya · kkm : di bawah KKM menjadi KKM · linear : terendah→batas bawah, tertinggi→batas atas (proporsional).
   Pengaman: hasil tidak pernah lebih kecil dari nilai murni; hasil katrol dibulatkan ke bilangan bulat. */
CC.KATROL_METODE = { murni: 'Nonaktif (nilai murni)', kkm: 'Angkat KKM', linear: 'Linear scaling' };
CC.katrolSetelan = function (pg, cfg) {
  var k = CC.json(pg && pg.katrol_json, null) || {}, ada = function (v) { return v !== undefined && v !== null && v !== '' && !isNaN(Number(v)); };
  return { metode: CC.KATROL_METODE[k.metode] ? k.metode : 'murni', bawah: ada(k.bawah) ? Number(k.bawah) : Number(cfg.kkm), atas: ada(k.atas) ? Number(k.atas) : 95, oleh: k.oleh || '', waktu: k.waktu || '' };
};
CC.katrolNilai = function (nilai, k, kkm) {
  var kosong = function (x) { return x === null || x === undefined || x === '' || isNaN(x); };
  if (!k || k.metode === 'kkm') { if (!k) return nilai.slice(); kkm = Number(kkm); return nilai.map(function (x) { return kosong(x) ? x : (x < kkm ? kkm : x); }); }
  if (k.metode !== 'linear') return nilai.slice();
  var isi = nilai.filter(function (x) { return !kosong(x); });
  if (!isi.length) return nilai.slice();
  var mn = Math.min.apply(null, isi), mx = Math.max.apply(null, isi), b = Number(k.bawah), a = Number(k.atas);
  if (mx <= mn || isNaN(a) || isNaN(b) || a <= b) return nilai.slice();
  return nilai.map(function (x) { if (kosong(x)) return x; var y = b + (x - mn) * (a - b) / (mx - mn); return Math.max(x, Math.min(100, Math.round(y))); });
};
/* baris NILAI_MAPEL milik siswa AKTIF di rombel pengampu (dasar terendah/tertinggi linear) */
CC.barisPg_ = function (pg) {
  var aktif = {}; CC.env.db.all('SISWA').forEach(function (s) { if (s.rombel_id === pg.rombel_id && CC.siswaAktif(s)) aktif[s.id] = 1; });
  return CC.env.db.all('NILAI_MAPEL').filter(function (r) { return r.pengampu_id === pg.id && aktif[r.siswa_id]; });
};
CC.nilaiKatrolPg_ = function (pg, rows, cfg) {
  var k = CC.katrolSetelan(pg, cfg), ids = [], v = [];
  rows.forEach(function (r) { ids.push(r.siswa_id); v.push(r.na === '' || r.na === null || r.na === undefined ? null : Number(r.na)); });
  var h = CC.katrolNilai(v, k, cfg.kkm), o = {};
  ids.forEach(function (id, i) { o[id] = { murni: v[i], nilai: h[i] }; });
  return o;
};
/* Sinkron nilai rapor (sesudah katrol) ke Buku Induk untuk sekumpulan pengampu */
CC.sinkronKatrol_ = function (daftarPg, cfg) {
  var grup = {};
  daftarPg.forEach(function (pg) {
    var h = CC.nilaiKatrolPg_(pg, CC.barisPg_(pg), cfg), g = grup[pg.ta + '|' + pg.semester] = grup[pg.ta + '|' + pg.semester] || {};
    Object.keys(h).forEach(function (sid) { (g[sid] = g[sid] || {})[pg.mapel] = h[sid].nilai === null ? '' : h[sid].nilai; });
  });
  Object.keys(grup).forEach(function (k) { var p = k.split('|'); CC.sinkronNilaiInduk_(p[0], String(p[1]), grup[k]); });
};

/* ---------- Akses ---------- */
CC.taSem = function (p) {
  var cfg = CC.raporCfg(), ta = CC.str(p && p.ta) || CC.ta().aktif, sem = String((p && p.semester) || cfg.semester);
  if (sem !== '1' && sem !== '2') throw CC.galat('VALIDATION', 'Semester harus 1 atau 2.');
  return { ta: ta, semester: sem };
};
CC.pengelolaRapor = function (u) { return u.peran === 'admin' || u.peran === 'operator'; };
CC.walinya = function (ctx) { if (ctx.user.peran !== 'walikelas') return ''; var me = CC.env.db.get('USER', ctx.user.id) || {}; return me.rombel_id || ''; };
CC.cekAksesPengampu = function (ctx, pg, ubah) {
  if (!pg) throw CC.galat('NOT_FOUND', 'Mapel/kelas tidak ditemukan. Muat ulang halaman.');
  if (CC.pengelolaRapor(ctx.user) || pg.guru_id === ctx.user.id) return true;
  if (!ubah && CC.walinya(ctx) === pg.rombel_id) return false;                 // wali kelas: lihat saja
  throw CC.galat('FORBIDDEN', 'Anda hanya boleh mengisi nilai mapel yang Anda ampu.');
};
CC.pengampuPublik = function (pg, peta) {
  var r = peta.rombel[pg.rombel_id] || {}, g = peta.user[pg.guru_id] || {}, st = peta.status ? peta.status[pg.id] : null;
  return { id: pg.id, ta: pg.ta, semester: String(pg.semester), rombel_id: pg.rombel_id, rombel: r.nama || '-', tingkat: r.tingkat || '', mapel: pg.mapel, guru_id: pg.guru_id || '', guru: g.nama || '',
    jumlah_slm: Number(pg.jumlah_slm || 1), final: pg.status === 'final', final_oleh: pg.final_oleh || '', urut: Number(pg.urut || 0),
    terisi: st ? st.terisi : 0, siswa: st ? st.siswa : 0, rata: st ? st.rata : null, capaian: pg.capaian || '', katrol: CC.json(pg.katrol_json, null) };
};
CC.petaRapor_ = function (ta, sem) {
  var db = CC.env.db, rombel = {}, user = {}, siswaPer = {};
  db.all('ROMBEL').forEach(function (r) { rombel[r.id] = r; });
  db.all('USER').forEach(function (u) { user[u.id] = u; });
  db.all('SISWA').forEach(function (s) { if (CC.siswaAktif(s)) (siswaPer[s.rombel_id] = siswaPer[s.rombel_id] || []).push(s); });
  var pg = db.all('RAPOR_MAPEL').filter(function (x) { return x.ta === ta && String(x.semester) === sem; });
  var idPg = {}; pg.forEach(function (x) { idPg[x.id] = x; });
  var status = {}, nilai = {};
  pg.forEach(function (x) { status[x.id] = { terisi: 0, siswa: (siswaPer[x.rombel_id] || []).length, jum: 0, rata: null }; });
  db.all('NILAI_MAPEL').forEach(function (n) {
    var p = idPg[n.pengampu_id]; if (!p) return;
    (nilai[n.pengampu_id] = nilai[n.pengampu_id] || {})[n.siswa_id] = n;
    if (n.na !== '' && n.na !== null && n.na !== undefined) { status[p.id].terisi++; status[p.id].jum += Number(n.na); }
  });
  Object.keys(status).forEach(function (k) { var s = status[k]; s.rata = s.terisi ? CC.bulat2(s.jum / s.terisi) : null; if (s.terisi > s.siswa) s.terisi = s.siswa; });
  return { rombel: rombel, user: user, siswaPer: siswaPer, pengampu: pg, status: status, nilai: nilai };
};
CC.statusPengampu = function (p) { return p.final ? 'final' : !p.terisi ? 'belum' : p.terisi >= p.siswa && p.siswa ? 'lengkap' : 'diisi'; };
CC.urutPengampu = function (peta) {
  return function (a, b) { return CC.urutRombel(peta.rombel[a.rombel_id] || {}, peta.rombel[b.rombel_id] || {}) || (Number(a.urut || 0) - Number(b.urut || 0)) || String(a.mapel).localeCompare(b.mapel); };
};

/* ========================================================================
   PENGATURAN & PENGAMPU
   ======================================================================== */
CC.A['rapor.config'] = { roles: ['operator', 'walikelas', 'guru'], fn: function () {
  var db = CC.env.db;
  return { cfg: CC.raporCfg(), ta: CC.ta(),
    guru: db.all('USER').filter(function (u) { return String(u.aktif) !== '0' && ['guru', 'walikelas', 'operator'].indexOf(u.peran) >= 0; })
      .map(function (u) { return { id: u.id, nama: u.nama, peran: u.peran }; }).sort(CC.urutNama) };
} };
CC.A['rapor.configSimpan'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var lama = CC.raporCfg(), o = {};
  Object.keys(CC.RAPOR_BAWAAN).forEach(function (k) { o[k] = p[k] !== undefined ? p[k] : lama[k]; });
  ['bobot_s', 'bobot_tgs', 'bobot_ns', 'bobot_asts', 'bobot_asas'].forEach(function (k) {
    var v = Number(String(o[k]).replace(',', '.')); if (isNaN(v) || v < 0 || v > 100) throw CC.galat('VALIDATION', 'Bobot harus angka 0–100.', (function () { var f = {}; f[k] = 'Tidak valid'; return f; })()); o[k] = v;
  });
  if (o.bobot_s + o.bobot_tgs <= 0) throw CC.galat('VALIDATION', 'Bobot S dan TGS tidak boleh keduanya nol.');
  if (o.bobot_ns + o.bobot_asts + o.bobot_asas <= 0) throw CC.galat('VALIDATION', 'Bobot NS, ASTS, dan ASAS tidak boleh semuanya nol.');
  ['kkm', 'batas_sm', 'batas_m', 'batas_cm'].forEach(function (k) { var v = CC.angkaNilai(o[k]); if (v === null || isNaN(v)) { var f = {}; f[k] = '0–100'; throw CC.galat('VALIDATION', 'KKM dan batas predikat harus angka 0–100.', f); } o[k] = v; });
  if (!(o.batas_sm > o.batas_m && o.batas_m > o.batas_cm)) throw CC.galat('VALIDATION', 'Batas predikat harus menurun: sangat mampu > mampu > cukup mampu.');
  ['label_sm', 'label_m', 'label_cm', 'label_pb'].forEach(function (k) { o[k] = CC.str(o[k]).slice(0, 40) || CC.RAPOR_BAWAAN[k]; });
  o.semester = String(o.semester) === '2' ? '2' : '1';
  o.kokurikuler = o.kokurikuler === true || String(o.kokurikuler) === '1' ? '1' : '0';
  o.slm_bawaan = Math.min(30, Math.max(1, Math.round(Number(o.slm_bawaan) || 4)));
  o.batas_input = /^\d{4}-\d{2}-\d{2}$/.test(CC.str(o.batas_input)) ? CC.str(o.batas_input) : '';
  o.tanggal_rapor = /^\d{4}-\d{2}-\d{2}$/.test(CC.str(o.tanggal_rapor)) ? CC.str(o.tanggal_rapor) : '';
  CC.setCfg('rapor', o);
  /* bobot/batas berubah → hitung ulang NA semua nilai TA & semester ini agar leger konsisten */
  var n = CC.hitungUlangRapor_(CC.ta().aktif, o.semester);
  CC.audit(ctx, 'rapor.config', 'Pengaturan rapor disimpan (' + n + ' nilai dihitung ulang)');
  return CC.raporCfg();
} };
CC.hitungUlangRapor_ = function (ta, sem) {
  var db = CC.env.db, cfg = CC.raporCfg(), pg = {}, n = 0;
  db.all('RAPOR_MAPEL').forEach(function (x) { if (x.ta === ta && String(x.semester) === sem) pg[x.id] = x; });
  var sinkron = {};
  db.all('NILAI_MAPEL').forEach(function (r) {
    var p = pg[r.pengampu_id]; if (!p) return;
    var b = { slm: (CC.json(r.slm_json, []) || []).map(function (x) { return { s: CC.angkaNilai(x.s), tgs: CC.angkaNilai(x.tgs) }; }), asts: CC.angkaNilai(r.asts), asas: CC.angkaNilai(r.asas) };
    var h = CC.hitungBaris(b, cfg), na = h.na === null ? '' : h.na, ns = h.ns === null ? '' : h.ns;
    if (String(na) !== String(r.na) || String(ns) !== String(r.ns) || h.predikat !== r.predikat) { db.update('NILAI_MAPEL', r.id, { ns: ns, na: na, predikat: h.predikat }); n++; }
    (sinkron[r.siswa_id] = sinkron[r.siswa_id] || {})[p.mapel] = na;
  });
  CC.sinkronKatrol_(Object.keys(pg).map(function (k) { return pg[k]; }), cfg);
  return n;
};
/* Tulis NA ke NILAI.nilai_json (Buku Induk) — satu sumber kebenaran untuk lembar induk */
CC.sinkronNilaiInduk_ = function (ta, sem, perSiswa) {
  var db = CC.env.db;
  Object.keys(perSiswa).forEach(function (sid) {
    var id = CC.idNilai(sid, ta, sem), r = db.get('NILAI', id), nilai = r ? (CC.json(r.nilai_json, {}) || {}) : {};
    Object.keys(perSiswa[sid]).forEach(function (m) { var v = perSiswa[sid][m]; if (v === '' || v === null) delete nilai[m]; else nilai[m] = Math.round(Number(v)); });
    if (r) db.update('NILAI', id, { nilai_json: JSON.stringify(nilai), diubah: CC.waktu() });
    else db.insert('NILAI', [{ id: id, siswa_id: sid, ta: ta, semester: sem, nilai_json: JSON.stringify(nilai), sakit: 0, izin: 0, alpha: 0, ekstra_json: '[]', keputusan: '', diubah: CC.waktu(), catatan_wali: '' }]);
  });
};

CC.A['rapor.pengampu.list'] = { roles: ['operator', 'walikelas', 'guru'], fn: function (ctx, p) {
  var t = CC.taSem(p), peta = CC.petaRapor_(t.ta, t.semester), u = ctx.user, wali = CC.walinya(ctx);
  var list = peta.pengampu.filter(function (x) {
    if (CC.pengelolaRapor(u)) return !p.rombel_id || x.rombel_id === p.rombel_id;
    return x.guru_id === u.id || (wali && x.rombel_id === wali && p.semua);
  }).sort(CC.urutPengampu(peta)).map(function (x) { var o = CC.pengampuPublik(x, peta); o.st = CC.statusPengampu(o); o.milikSaya = x.guru_id === u.id; return o; });
  return { ta: t.ta, semester: t.semester, pengampu: list, cfg: CC.raporCfg() };
} };
CC.A['rapor.pengampu.simpan'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, t = CC.taSem(p), id = CC.str(p.id), mapel = CC.str(p.mapel), rid = CC.str(p.rombel_id);
  CC.wajib({ rombel_id: rid, mapel: mapel }, ['rombel_id', 'mapel']);
  if (!db.get('ROMBEL', rid)) throw CC.galat('VALIDATION', 'Rombel tidak ditemukan.', { rombel_id: 'Pilih rombel' });
  var n = Math.round(Number(p.jumlah_slm) || 0);
  if (n < 1 || n > 30) throw CC.galat('VALIDATION', 'Jumlah SLM 1–30.', { jumlah_slm: '1–30' });
  if (p.guru_id) { var g = db.get('USER', p.guru_id); if (!g) throw CC.galat('VALIDATION', 'Guru tidak ditemukan.', { guru_id: 'Pilih guru' }); }
  var dup = db.all('RAPOR_MAPEL').filter(function (x) { return x.ta === t.ta && String(x.semester) === t.semester && x.rombel_id === rid && String(x.mapel).toLowerCase() === mapel.toLowerCase() && x.id !== id; })[0];
  if (dup) throw CC.galat('VALIDATION', 'Mapel ' + mapel + ' sudah ada di rombel ini.', { mapel: 'Sudah ada' });
  var isi = { ta: t.ta, semester: t.semester, rombel_id: rid, mapel: mapel, guru_id: CC.str(p.guru_id), jumlah_slm: n, diubah: CC.waktu() };
  if (id && db.get('RAPOR_MAPEL', id)) {
    var lama = db.get('RAPOR_MAPEL', id);
    if (lama.mapel !== mapel) CC.gantiMapelInduk_(lama, mapel);
    db.update('RAPOR_MAPEL', id, isi);
    if (lama.mapel !== mapel) CC.sinkronKatrol_([db.get('RAPOR_MAPEL', id)], CC.raporCfg());
  } else { id = CC.id('RM'); isi.id = id; isi.status = 'terbuka'; isi.urut = Number(p.urut || 0); db.insert('RAPOR_MAPEL', [isi]); }
  CC.audit(ctx, 'rapor.pengampu', (db.get('ROMBEL', rid) || {}).nama + ' · ' + mapel + ' · ' + n + ' SLM');
  return { id: id };
} };
CC.gantiMapelInduk_ = function (pg, baru) {
  var per = {}; CC.env.db.all('NILAI_MAPEL').forEach(function (r) { if (r.pengampu_id === pg.id) { (per[r.siswa_id] = {})[pg.mapel] = ''; per[r.siswa_id][baru] = r.na; } });
  CC.sinkronNilaiInduk_(pg.ta, String(pg.semester), per);
};
/* Guru pengampu boleh mengubah jumlah SLM mapelnya sendiri (selama belum final) */
CC.A['rapor.pengampu.slm'] = { roles: ['operator', 'walikelas', 'guru'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id);
  CC.cekAksesPengampu(ctx, pg, true);
  if (pg.status === 'final') throw CC.galat('VALIDATION', 'Nilai sudah final. Minta operator membuka kunci dulu.');
  var n = Math.round(Number(p.jumlah_slm) || 0); if (n < 1 || n > 30) throw CC.galat('VALIDATION', 'Jumlah SLM 1–30.');
  db.update('RAPOR_MAPEL', pg.id, { jumlah_slm: n, diubah: CC.waktu() });
  return { jumlah_slm: n };
} };
CC.A['rapor.pengampu.hapus'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id); if (!pg) throw CC.galat('NOT_FOUND', 'Data tidak ditemukan.');
  var per = {};
  db.all('NILAI_MAPEL').filter(function (r) { return r.pengampu_id === pg.id; }).forEach(function (r) { (per[r.siswa_id] = {})[pg.mapel] = ''; db.remove('NILAI_MAPEL', r.id); });
  CC.sinkronNilaiInduk_(pg.ta, String(pg.semester), per);
  db.remove('RAPOR_MAPEL', pg.id);
  CC.audit(ctx, 'rapor.pengampu', 'Hapus ' + pg.mapel + ' ' + ((db.get('ROMBEL', pg.rombel_id) || {}).nama || ''));
  return { ok: true };
} };
/* Buat pengampu sekaligus dari daftar mapel tiap rombel (Rombel & Wali Kelas) — guru diisi kemudian */
CC.A['rapor.pengampu.otomatis'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, t = CC.taSem(p), cfg = CC.raporCfg(), ada = {}, baru = [];
  db.all('RAPOR_MAPEL').forEach(function (x) { if (x.ta === t.ta && String(x.semester) === t.semester) ada[x.rombel_id + '|' + String(x.mapel).toLowerCase()] = 1; });
  db.all('ROMBEL').map(CC.rombelPublik).sort(CC.urutRombel).forEach(function (r) {
    if (p.rombel_id && r.id !== p.rombel_id) return;
    r.mapel.forEach(function (m, i) {
      if (ada[r.id + '|' + m.toLowerCase()]) return;
      baru.push({ id: CC.id('RM'), ta: t.ta, semester: t.semester, rombel_id: r.id, mapel: m, guru_id: '', jumlah_slm: cfg.slm_bawaan, status: 'terbuka', diubah: CC.waktu(), final_oleh: '', urut: i });
    });
  });
  if (baru.length) db.insert('RAPOR_MAPEL', baru);
  /* salin guru dari semester sebelumnya bila ada (rombel & mapel sama) */
  var lalu = {}; db.all('RAPOR_MAPEL').forEach(function (x) { if (x.guru_id && !(x.ta === t.ta && String(x.semester) === t.semester)) lalu[x.rombel_id + '|' + String(x.mapel).toLowerCase()] = x.guru_id; });
  baru.forEach(function (b) { var g = lalu[b.rombel_id + '|' + b.mapel.toLowerCase()]; if (g) db.update('RAPOR_MAPEL', b.id, { guru_id: g }); });
  CC.audit(ctx, 'rapor.pengampu', baru.length + ' mapel dibuat otomatis untuk TA ' + t.ta + ' semester ' + t.semester);
  return { jumlah: baru.length };
} };
/* Kunci/final: guru pengampu mengunci; membuka kunci hanya operator/admin */
CC.A['rapor.kunci'] = { roles: ['operator', 'walikelas', 'guru'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id);
  CC.cekAksesPengampu(ctx, pg, true);
  if (p.final) {
    var peta = CC.petaRapor_(pg.ta, String(pg.semester)), st = peta.status[pg.id];
    if (st.terisi < st.siswa) throw CC.galat('VALIDATION', 'Belum bisa final: ' + (st.siswa - st.terisi) + ' siswa belum punya nilai akhir.');
    db.update('RAPOR_MAPEL', pg.id, { status: 'final', final_oleh: ctx.user.nama + ' · ' + CC.waktu(), diubah: CC.waktu() });
  } else {
    if (!CC.pengelolaRapor(ctx.user)) throw CC.galat('FORBIDDEN', 'Hanya operator yang dapat membuka kunci nilai.');
    db.update('RAPOR_MAPEL', pg.id, { status: 'terbuka', final_oleh: '', diubah: CC.waktu() });
  }
  CC.audit(ctx, 'rapor.kunci', (p.final ? 'Final ' : 'Buka kunci ') + pg.mapel + ' ' + ((db.get('ROMBEL', pg.rombel_id) || {}).nama || ''));
  return { final: !!p.final };
} };

/* ========================================================================
   INPUT NILAI (grid SLM dinamis)
   ======================================================================== */
CC.A['rapor.nilai.get'] = { roles: ['operator', 'walikelas', 'guru'], fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id), boleh = CC.cekAksesPengampu(ctx, pg, false);
  var peta = CC.petaRapor_(pg.ta, String(pg.semester)), info = CC.pengampuPublik(pg, peta), isi = peta.nilai[pg.id] || {};
  var siswa = (peta.siswaPer[pg.rombel_id] || []).slice().sort(CC.urutNama).map(function (s) {
    var r = isi[s.id];
    return { id: s.id, nis: s.nis, nisn: s.nisn, nama: s.nama, jk: s.jk,
      slm: r ? (CC.json(r.slm_json, []) || []) : [], asts: r ? r.asts : '', asas: r ? r.asas : '', ns: r ? r.ns : '', na: r ? r.na : '', predikat: r ? r.predikat : '', capaian: r ? (r.capaian || '') : '' };
  });
  info.st = CC.statusPengampu(info);
  return { pengampu: info, cfg: CC.raporCfg(), siswa: siswa, bisaUbah: boleh && !info.final, bisaBuka: CC.pengelolaRapor(ctx.user) };
} };
CC.A['rapor.nilai.simpan'] = { roles: ['operator', 'walikelas', 'guru'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id);
  CC.cekAksesPengampu(ctx, pg, true);
  if (pg.status === 'final') throw CC.galat('VALIDATION', 'Nilai sudah final dan terkunci. Minta operator membuka kunci.');
  var cfg = CC.raporCfg(), nSlm = Number(pg.jumlah_slm || 1), salah = [], jumlah = 0, sinkron = {};
  var anggota = {}; db.all('SISWA').forEach(function (s) { if (s.rombel_id === pg.rombel_id && CC.siswaAktif(s)) anggota[s.id] = s; });
  var cek = function (s, label, v) { var x = CC.angkaNilai(v); if (x !== null && isNaN(x)) { salah.push(s.nama + ' · ' + label + ': "' + v + '"'); return null; } return x; };
  (p.baris || []).slice(0, 80).forEach(function (b) {
    var s = anggota[b.siswa_id]; if (!s) return;
    var slm = [];
    for (var i = 0; i < nSlm; i++) { var x = (b.slm || [])[i] || {}; slm.push({ s: cek(s, 'S' + (i + 1), x.s), tgs: cek(s, 'TGS' + (i + 1), x.tgs) }); }
    var asts = cek(s, 'ASTS', b.asts), asas = cek(s, 'ASAS', b.asas), h = CC.hitungBaris({ slm: slm, asts: asts, asas: asas }, cfg);
    var simpanSlm = slm.map(function (x) { return { s: x.s === null ? '' : x.s, tgs: x.tgs === null ? '' : x.tgs }; });
    while (simpanSlm.length && simpanSlm[simpanSlm.length - 1].s === '' && simpanSlm[simpanSlm.length - 1].tgs === '') simpanSlm.pop();
    var id = pg.id + '_' + s.id, isi = { pengampu_id: pg.id, siswa_id: s.id, slm_json: JSON.stringify(simpanSlm), ns: h.ns === null ? '' : h.ns,
      asts: asts === null ? '' : asts, asas: asas === null ? '' : asas, na: h.na === null ? '' : h.na, predikat: h.predikat, diubah: CC.waktu(), oleh: ctx.user.nama };
    if (db.get('NILAI_MAPEL', id)) db.update('NILAI_MAPEL', id, isi); else { isi.id = id; db.insert('NILAI_MAPEL', [isi]); }
    jumlah++;
  });
  if (salah.length) throw CC.galat('VALIDATION', 'Nilai harus angka 0–100 (koma atau titik). Periksa: ' + salah.slice(0, 5).join('; ') + (salah.length > 5 ? ' …' : ''));
  CC.sinkronKatrol_([pg], cfg);
  db.update('RAPOR_MAPEL', pg.id, { diubah: CC.waktu() });
  CC.audit(ctx, 'rapor.nilai', pg.mapel + ' ' + ((db.get('ROMBEL', pg.rombel_id) || {}).nama || '') + ' (' + jumlah + ' siswa)');
  return { jumlah: jumlah };
} };

/* ========================================================================
   LEGER, DATA WALI (kehadiran, ekskul, catatan) & CETAK RAPOR
   ======================================================================== */
CC.rombelRapor_ = function (ctx, p) {
  var wali = CC.walinya(ctx), rid = wali || CC.str(p.rombel_id);
  if (ctx.user.peran === 'walikelas' && !wali) throw CC.galat('FORBIDDEN', 'Akun wali kelas Anda belum dihubungkan ke rombel. Hubungi admin.');
  if (!rid) { var r0 = CC.env.db.all('ROMBEL').slice().sort(CC.urutRombel)[0]; rid = r0 ? r0.id : ''; }
  var r = CC.env.db.get('ROMBEL', rid); if (!r) throw CC.galat('NOT_FOUND', 'Rombel tidak ditemukan.');
  return r;
};
CC.legerData_ = function (r, ta, sem, murni) {
  var db = CC.env.db, peta = CC.petaRapor_(ta, sem), cfg = CC.raporCfg();
  var pg = peta.pengampu.filter(function (x) { return x.rombel_id === r.id; }).sort(CC.urutPengampu(peta));
  var mapel = pg.map(function (x) { var o = CC.pengampuPublik(x, peta); o.st = CC.statusPengampu(o); o.katrol = CC.katrolSetelan(x, cfg); return o; });
  var siswa = (peta.siswaPer[r.id] || []).slice().sort(CC.urutNama), induk = {};
  db.all('NILAI').forEach(function (n) { if (n.ta === ta && String(n.semester) === sem) induk[n.siswa_id] = n; });
  /* nilai per mapel: murni → katrol (terendah/tertinggi dihitung dari siswa aktif rombel ini) */
  var nilaiM = {}, katrolAktif = false;
  mapel.forEach(function (m, i) {
    var v = siswa.map(function (s) { var x = ((peta.nilai[m.id] || {})[s.id] || {}).na; return x === '' || x === undefined || x === null ? null : Number(x); });
    var h = murni ? v : CC.katrolNilai(v, m.katrol, cfg.kkm), o = {};
    if (!murni && m.katrol.metode !== 'murni') katrolAktif = true;
    siswa.forEach(function (s, j) { o[s.id] = { murni: v[j], nilai: h[j] }; });
    nilaiM[m.id] = o;
  });
  var baris = siswa.map(function (s) {
    var nilai = {}, asli = {}, khusus = {}, jum = 0, n = 0;
    mapel.forEach(function (m) {
      var x = nilaiM[m.id][s.id]; nilai[m.id] = x.nilai; asli[m.id] = x.murni;
      if (x.nilai !== null) { jum += x.nilai; n++; }
      var c = ((peta.nilai[m.id] || {})[s.id] || {}).capaian; if (c) khusus[m.id] = c;
    });
    var ni = induk[s.id] || {};
    return { id: s.id, nis: s.nis, nisn: s.nisn, nama: s.nama, jk: s.jk, nilai: nilai, murni: asli, capaianKhusus: khusus, jumlah: CC.bulat2(jum), rata: n ? CC.bulat2(jum / n) : null, terisi: n,
      sakit: Number(ni.sakit || 0), izin: Number(ni.izin || 0), alpha: Number(ni.alpha || 0), ekstra: CC.json(ni.ekstra_json, []) || [], catatan: ni.catatan_wali || '', keputusan: ni.keputusan || '', kokurikuler: ni.kokurikuler || '' };
  });
  var rank = CC.peringkat(baris.map(function (b) { return { id: b.id, nilai: b.rata }; }));
  baris.forEach(function (b) { b.peringkat = rank[b.id] || null; });
  var rataMapel = {}; mapel.forEach(function (m) { var v = baris.map(function (b) { return b.nilai[m.id]; }).filter(function (x) { return x !== null; }); rataMapel[m.id] = v.length ? CC.bulat2(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null; });
  return { rombel: CC.rombelPublik(r), ta: ta, semester: sem, cfg: cfg, mapel: mapel, baris: baris, rataMapel: rataMapel, murni: !!murni, katrolAktif: katrolAktif };
};
CC.A['rapor.leger'] = { roles: ['operator', 'walikelas'], fn: function (ctx, p) {
  var t = CC.taSem(p), r = CC.rombelRapor_(ctx, p);
  return CC.legerData_(r, t.ta, t.semester, p.murni === true || p.murni === '1');
} };
CC.A['rapor.wali.simpan'] = { roles: ['operator', 'walikelas'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, t = CC.taSem(p), r = CC.rombelRapor_(ctx, p), n = 0;
  (p.baris || []).slice(0, 80).forEach(function (b) {
    var s = db.get('SISWA', b.siswa_id); if (!s || s.rombel_id !== r.id) return;
    var abs = function (v) { v = Number(v || 0); return isNaN(v) || v < 0 ? 0 : Math.min(365, Math.round(v)); };
    var isi = { sakit: abs(b.sakit), izin: abs(b.izin), alpha: abs(b.alpha), catatan_wali: CC.str(b.catatan).slice(0, 600), diubah: CC.waktu(),
      ekstra_json: JSON.stringify((b.ekstra || []).filter(function (e) { return e && CC.str(e.nama); }).slice(0, 6).map(function (e) { return { nama: CC.str(e.nama), nilai: CC.str(e.nilai), keterangan: CC.str(e.keterangan) }; })) };
    if (b.keputusan !== undefined) isi.keputusan = CC.str(b.keputusan);
    if (b.kokurikuler !== undefined) isi.kokurikuler = CC.str(b.kokurikuler).slice(0, 1000);
    var id = CC.idNilai(s.id, t.ta, t.semester);
    if (db.get('NILAI', id)) db.update('NILAI', id, isi);
    else { isi.id = id; isi.siswa_id = s.id; isi.ta = t.ta; isi.semester = t.semester; isi.nilai_json = '{}'; if (isi.keputusan === undefined) isi.keputusan = ''; db.insert('NILAI', [isi]); }
    n++;
  });
  CC.audit(ctx, 'rapor.wali', 'Kehadiran/ekskul/catatan ' + r.nama + ' (' + n + ' siswa)');
  return { jumlah: n };
} };
/* Kalimat capaian gaya rapor: "Mencapai Kompetensi dengan sangat baik dalam hal …".
   materi = isian guru per mapel ("dalam hal …"); kosong → "capaian pembelajaran <mapel>". */
CC.tingkatCapaian = function (na, cfg) { na = Number(na); return na >= cfg.batas_sm ? 'sangat baik' : na >= cfg.batas_m ? 'baik' : na >= cfg.batas_cm ? 'cukup' : ''; };
CC.deskripsiCapaian = function (nama, mapel, na, cfg, materi) {
  if (na === null || na === undefined || na === '') return '';
  var hal = CC.str(materi).replace(/^dalam hal\s+/i, '').replace(/[.\s]+$/, '') || ('capaian pembelajaran ' + mapel), t = CC.tingkatCapaian(na, cfg);
  return t ? 'Mencapai Kompetensi dengan ' + t + ' dalam hal ' + hal + '.' : 'Perlu bimbingan dalam hal ' + hal + '.';
};
CC.A['rapor.cetak'] = { roles: ['operator', 'walikelas'], fn: function (ctx, p) {
  var t = CC.taSem(p), r = CC.rombelRapor_(ctx, p), L = CC.legerData_(r, t.ta, t.semester), db = CC.env.db, pilih = {};
  (p.siswa_ids || []).forEach(function (id) { pilih[id] = 1; });
  var siswa = L.baris.filter(function (b) { return !(p.siswa_ids && p.siswa_ids.length) || pilih[b.id]; }).map(function (b) {
    var s = db.get('SISWA', b.id) || {};
    b.nilaiMapel = L.mapel.map(function (m) { var v = b.nilai[m.id]; return { mapel: m.mapel, na: v, predikat: CC.predikat(v, L.cfg), deskripsi: b.capaianKhusus[m.id] || CC.deskripsiCapaian(b.nama, m.mapel, v, L.cfg, m.capaian) }; });
    b.nis = s.nis; b.nisn = s.nisn; return b;
  });
  return { sekolah: CC.sekolah(), rombel: L.rombel, ta: t.ta, semester: t.semester, cfg: L.cfg, siswa: siswa };
} };
/* Guru pengampu: isian "dalam hal …" per mapel + kalimat khusus per siswa (opsional) */
CC.A['rapor.capaian.simpan'] = { roles: ['operator', 'walikelas', 'guru'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id);
  CC.cekAksesPengampu(ctx, pg, true);
  if (pg.status === 'final') throw CC.galat('VALIDATION', 'Nilai sudah final dan terkunci. Minta operator membuka kunci.');
  db.update('RAPOR_MAPEL', pg.id, { capaian: CC.str(p.capaian).replace(/^dalam hal\s+/i, '').slice(0, 300), diubah: CC.waktu() });
  var anggota = {}; db.all('SISWA').forEach(function (s) { if (s.rombel_id === pg.rombel_id && CC.siswaAktif(s)) anggota[s.id] = 1; });
  var n = 0;
  (p.baris || []).slice(0, 80).forEach(function (b) {
    if (!anggota[b.siswa_id]) return;
    var id = pg.id + '_' + b.siswa_id, r = db.get('NILAI_MAPEL', id), c = CC.str(b.capaian).slice(0, 500);
    if (r) { if (String(r.capaian || '') !== c) { db.update('NILAI_MAPEL', id, { capaian: c }); n++; } }
    else if (c) { db.insert('NILAI_MAPEL', [{ id: id, pengampu_id: pg.id, siswa_id: b.siswa_id, slm_json: '[]', ns: '', asts: '', asas: '', na: '', predikat: '', diubah: CC.waktu(), oleh: ctx.user.nama, capaian: c }]); n++; }
  });
  CC.audit(ctx, 'rapor.capaian', pg.mapel + ' ' + ((db.get('ROMBEL', pg.rombel_id) || {}).nama || '') + ' (' + n + ' kalimat khusus)');
  return { jumlah: n };
} };

/* ========================================================================
   KATROL NILAI — guru mapel (mapelnya), wali kelas (rombelnya), admin (semua)
   ======================================================================== */
CC.aksesKatrol_ = function (ctx, pg) {
  if (!pg) return false;
  if (ctx.user.peran === 'admin' || pg.guru_id === ctx.user.id) return true;
  var w = CC.walinya(ctx); return !!(w && pg.rombel_id === w);
};
CC.A['rapor.katrol.list'] = { roles: ['walikelas', 'guru'], fn: function (ctx, p) {
  var t = CC.taSem(p), peta = CC.petaRapor_(t.ta, t.semester), cfg = CC.raporCfg();
  var list = peta.pengampu.filter(function (x) { return CC.aksesKatrol_(ctx, x) && (!p.rombel_id || x.rombel_id === p.rombel_id); }).sort(CC.urutPengampu(peta)).map(function (x) {
    var o = CC.pengampuPublik(x, peta), k = CC.katrolSetelan(x, cfg);
    var v = (peta.siswaPer[x.rombel_id] || []).map(function (s) { var r = (peta.nilai[x.id] || {})[s.id]; return r && r.na !== '' && r.na !== null && r.na !== undefined ? Number(r.na) : null; }).filter(function (y) { return y !== null; });
    var h = CC.katrolNilai(v, k, cfg.kkm);
    o.katrol = k; o.min = v.length ? Math.min.apply(null, v) : null; o.max = v.length ? Math.max.apply(null, v) : null;
    o.naik = h.filter(function (y, i) { return y !== v[i]; }).length; o.bawahKkm = v.filter(function (y) { return y < cfg.kkm; }).length;
    return o;
  });
  return { ta: t.ta, semester: t.semester, cfg: cfg, pengampu: list, admin: ctx.user.peran === 'admin' };
} };
CC.A['rapor.katrol.data'] = { roles: ['walikelas', 'guru'], fn: function (ctx, p) {
  var db = CC.env.db, pg = db.get('RAPOR_MAPEL', p.id), cfg = CC.raporCfg();
  if (!pg) throw CC.galat('NOT_FOUND', 'Mapel/kelas tidak ditemukan.');
  if (!CC.aksesKatrol_(ctx, pg)) throw CC.galat('FORBIDDEN', 'Anda tidak berhak mengatur katrol mapel ini.');
  var peta = CC.petaRapor_(pg.ta, String(pg.semester)), isi = peta.nilai[pg.id] || {};
  var siswa = (peta.siswaPer[pg.rombel_id] || []).slice().sort(CC.urutNama).map(function (s) { var r = isi[s.id]; return { id: s.id, nama: s.nama, nis: s.nis, na: r && r.na !== '' && r.na !== null && r.na !== undefined ? Number(r.na) : null }; });
  return { pengampu: CC.pengampuPublik(pg, peta), katrol: CC.katrolSetelan(pg, cfg), cfg: cfg, siswa: siswa };
} };
CC.A['rapor.katrol.simpan'] = { roles: ['walikelas', 'guru'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, cfg = CC.raporCfg(), m = CC.str(p.metode);
  if (!CC.KATROL_METODE[m]) throw CC.galat('VALIDATION', 'Pilih metode katrol.');
  var k = { metode: m, oleh: ctx.user.nama, waktu: CC.waktu() };
  if (m === 'linear') {
    var b = CC.angkaNilai(p.bawah), a = CC.angkaNilai(p.atas);
    if (b === null || isNaN(b)) throw CC.galat('VALIDATION', 'Target batas bawah harus angka 0–100.', { bawah: '0–100' });
    if (a === null || isNaN(a)) throw CC.galat('VALIDATION', 'Target batas atas harus angka 0–100.', { atas: '0–100' });
    if (b >= a) throw CC.galat('VALIDATION', 'Target batas bawah harus lebih kecil dari batas atas.', { bawah: 'Harus < batas atas' });
    k.bawah = b; k.atas = a;
  }
  var ids = (p.ids || []).slice(0, 300), daftar = [];
  if (!ids.length) throw CC.galat('VALIDATION', 'Pilih minimal satu mapel.');
  ids.forEach(function (id) {
    var pg = db.get('RAPOR_MAPEL', id); if (!pg) return;
    if (!CC.aksesKatrol_(ctx, pg)) throw CC.galat('FORBIDDEN', 'Anda tidak berhak mengatur katrol ' + pg.mapel + '.');
    db.update('RAPOR_MAPEL', id, { katrol_json: JSON.stringify(k), diubah: CC.waktu() });
    daftar.push(db.get('RAPOR_MAPEL', id));
  });
  CC.sinkronKatrol_(daftar, cfg);
  CC.audit(ctx, 'rapor.katrol', CC.KATROL_METODE[m] + (m === 'linear' ? ' ' + k.bawah + '–' + k.atas : '') + ' untuk ' + daftar.length + ' mapel-kelas');
  return { jumlah: daftar.length, katrol: CC.katrolSetelan({ katrol_json: JSON.stringify(k) }, cfg) };
} };

/* ========================================================================
   DASBOR RAPOR (KPI, rata-rata per mapel, progres guru, tenggat)
   ======================================================================== */
CC.A['rapor.dasbor'] = { roles: ['operator', 'walikelas', 'guru'], fn: function (ctx, p) {
  var t = CC.taSem(p), peta = CC.petaRapor_(t.ta, t.semester), u = ctx.user, wali = CC.walinya(ctx), cfg = CC.raporCfg();
  var pg = peta.pengampu.filter(function (x) { return CC.pengelolaRapor(u) || x.guru_id === u.id || (wali && x.rombel_id === wali); })
    .sort(CC.urutPengampu(peta)).map(function (x) { var o = CC.pengampuPublik(x, peta); o.st = CC.statusPengampu(o); o.milikSaya = x.guru_id === u.id; return o; });
  var rombelLingkup = {}; pg.forEach(function (x) { rombelLingkup[x.rombel_id] = 1; }); if (wali) rombelLingkup[wali] = 1;
  var totalSiswa = Object.keys(rombelLingkup).reduce(function (a, rid) { return a + (peta.siswaPer[rid] || []).length; }, 0);
  if (CC.pengelolaRapor(u)) totalSiswa = Object.keys(peta.siswaPer).reduce(function (a, k) { return a + peta.siswaPer[k].length; }, 0);
  var hit = { lengkap: 0, diisi: 0, belum: 0, final: 0 }; pg.forEach(function (x) { hit[x.st]++; });
  var perMapel = {};
  pg.forEach(function (x) { var m = perMapel[x.mapel] = perMapel[x.mapel] || { mapel: x.mapel, jum: 0, n: 0, kelas: 0, lengkap: 0 }; m.kelas++; if (x.st === 'lengkap' || x.st === 'final') m.lengkap++; if (x.rata !== null) { m.jum += x.rata * x.terisi; m.n += x.terisi; } });
  var grafik = Object.keys(perMapel).map(function (k) { var m = perMapel[k]; return { mapel: m.mapel, rata: m.n ? CC.bulat2(m.jum / m.n) : null, lengkap: m.lengkap === m.kelas, kelas: m.kelas, kelasLengkap: m.lengkap }; });
  var guru = {};
  pg.forEach(function (x) { var k = x.guru_id || '-'; var g = guru[k] = guru[k] || { id: k, nama: x.guru || 'Belum ditentukan', total: 0, selesai: 0, terisi: 0, siswa: 0 }; g.total++; if (x.st === 'lengkap' || x.st === 'final') g.selesai++; g.terisi += x.terisi; g.siswa += x.siswa; });
  var daftarGuru = Object.keys(guru).map(function (k) { var g = guru[k]; g.persen = g.siswa ? Math.round(g.terisi / g.siswa * 100) : 0; g.st = g.selesai === g.total ? 'selesai' : g.terisi ? 'diisi' : 'belum'; return g; })
    .sort(function (a, b) { return a.persen - b.persen || a.nama.localeCompare(b.nama); });
  var totalSel = pg.reduce(function (a, x) { return a + x.siswa; }, 0), terisi = pg.reduce(function (a, x) { return a + x.terisi; }, 0);
  var sisaHari = null;
  if (cfg.batas_input) { var d = cfg.batas_input.split('-'), b = new Date(+d[0], +d[1] - 1, +d[2]), now = CC.env.now(), h0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); sisaHari = Math.round((b - h0) / 864e5); }
  return { ta: t.ta, semester: t.semester, cfg: cfg, kpi: { siswa: totalSiswa, mapel: pg.length, lengkap: hit.lengkap + hit.final, final: hit.final, diisi: hit.diisi, belum: hit.belum },
    grafik: grafik, guru: CC.pengelolaRapor(u) ? daftarGuru : [], pengingat: pg.filter(function (x) { return x.milikSaya && x.st !== 'final'; }).slice(0, 8),
    persen: totalSel ? Math.round(terisi / totalSel * 100) : 0, terisi: terisi, totalSel: totalSel, sisaHari: sisaHari, peran: u.peran };
} };

/* Kartu ringkas di Dasbor utama */
CC.kartuRapor = function (ctx, out) {
  try {
    var d = CC.A['rapor.dasbor'].fn(ctx, {});
    if (!d.kpi.mapel) return;
    out.kartu.push({ id: 'rapor', judul: 'Nilai rapor terisi', nilai: d.persen, persen: true, sub: d.kpi.lengkap + '/' + d.kpi.mapel + ' mapel-kelas lengkap · semester ' + d.semester, ikon: 'chart', warna: 'hijau' });
  } catch (e) { }
};
