/* ==========================================================================
   AKSARA — Mode demo (dimuat HANYA bila config.js belum berisi GAS_API_URL).
   Menjalankan logika yang SAMA (logika-inti.js) dengan adaptor localStorage,
   meniru doPost GAS: batch, _sesudah, ms, v, dan latensi jaringan.
   ========================================================================== */
var Demo = (function () {
  var KUNCI = 'aksara_demo_db_v6', KSEC = 'aksara_demo_secret';
  /* Penyimpanan aman: bila localStorage diblokir (mis. bingkai pratinjau), pakai memori */
  var MEM = {}, LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return MEM[k] === undefined ? null : MEM[k]; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { MEM[k] = v; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { delete MEM[k]; } }
  };

  /* ---------- SHA-256 & HMAC murni JS (sinkron) ---------- */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) { return Array.prototype.slice.call(new TextEncoder().encode(s)); }
  function sha256(b) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = b.length * 8, m = b.slice(); m.push(0x80); while (m.length % 64 !== 56) m.push(0);
    for (var i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (l >>> (i * 8)) & 0xff);
    var w = new Array(64);
    for (var o = 0; o < m.length; o += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[o + t * 4] << 24) | (m[o + t * 4 + 1] << 16) | (m[o + t * 4 + 2] << 8) | m[o + t * 4 + 3];
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3), s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7)), ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[t] + w[t]) | 0, S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10)), mj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = []; H.forEach(function (v) { out.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff); }); return out;
  }
  function hmacBytes(kunci, pesan) {
    var k = utf8(kunci); if (k.length > 64) k = sha256(k); while (k.length < 64) k.push(0);
    var ip = k.map(function (x) { return x ^ 0x36; }), op = k.map(function (x) { return x ^ 0x5c; });
    return sha256(op.concat(sha256(ip.concat(utf8(pesan)))));
  }
  function b64Bytes(b, web) { var s = ''; b.forEach(function (x) { s += String.fromCharCode(x); }); s = btoa(s); return web ? s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : s; }
  function b64(s) { return b64Bytes(utf8(s), true); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new TextDecoder().decode(arr); }
  function uuid() { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); var b = new Uint8Array(16); crypto.getRandomValues(b); return Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); }
  function secret() { var s = LS.get(KSEC); if (!s) { s = uuid() + uuid(); LS.set(KSEC, s); } return s; }

  /* ---------- DB localStorage (tabel penuh di memori, disimpan setelah tulis) ---------- */
  var db = null, cache = {};
  function muat() { if (db) return db; try { db = JSON.parse(LS.get(KUNCI) || 'null'); } catch (e) { db = null; } if (!db) db = { tabel: {}, rev: {} }; return db; }
  function simpan() { try { LS.set(KUNCI, JSON.stringify(db)); } catch (e) { console.warn('Penyimpanan demo penuh', e); } }
  function tab(t) { var d = muat(); return d.tabel[t] = d.tabel[t] || []; }
  var DBA = {
    all: function (t) { return tab(t); },
    get: function (t, id) { return tab(t).filter(function (r) { return r.id === id; })[0] || null; },
    insert: function (t, rows) { var a = tab(t); rows.forEach(function (r) { var o = {}; CC.SKEMA[t].forEach(function (k) { o[k] = r[k] === undefined ? '' : r[k]; }); a.push(o); }); },
    update: function (t, id, patch) { var r = DBA.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.'); Object.keys(patch).forEach(function (k) { r[k] = patch[k] === null || patch[k] === undefined ? '' : (typeof patch[k] === 'object' ? JSON.stringify(patch[k]) : patch[k]); }); },
    remove: function (t, id) { var d = muat(); d.tabel[t] = tab(t).filter(function (r) { return r.id !== id; }); }
  };

  CC.env = {
    db: DBA,
    now: function () { return new Date(); },
    uuid: uuid, b64: b64, unb64: unb64,
    hmac: function (s) { return b64Bytes(hmacBytes(secret(), s), true); },
    hmacQR: function (s) { var k = LS.get(KSEC + '_qr'); if (!k) { k = uuid() + uuid(); LS.set(KSEC + '_qr', k); } return b64Bytes(hmacBytes(k, s), true); },
    hashPass: function (pass, salt) { var h = String(pass); for (var i = 0; i < 300; i++) h = b64Bytes(hmacBytes(salt, h + salt)); return h; },
    lock: function (fn) { var cad = JSON.stringify(muat()); try { var r = fn(); simpan(); return r; } catch (e) { db = JSON.parse(cad); throw e; } },
    revAt: function (uid) { return Number(muat().rev[uid] || 0); },
    revoke: function (uid) { muat().rev[uid] = Date.now(); simpan(); },
    cacheGet: function (k) { var c = cache[k]; return c && c.x > Date.now() ? c.v : null; },
    cachePut: function (k, v, detik) { cache[k] = { v: v, x: Date.now() + detik * 1000 }; },
    darurat: function () { return {}; },
    simpanBerkas: function (dataUrl) { return { id: 'demo', url: dataUrl }; },
    salinDatabase: function () { throw CC.galat('VALIDATION', 'Mode demo tidak terhubung ke Google Drive. Pakai Unduh JSON.'); },
    antreanBaru: function (n) { NQ += (n || 1); },
    rahasia: function (k) { var v = LS.get('aksara_demo_rahasia_' + k) || ''; return { ada: !!v, samar: !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3) }; },
    setRahasia: function (k, v) { if (v === '__HAPUS__') LS.del('aksara_demo_rahasia_' + k); else LS.set('aksara_demo_rahasia_' + k, v); },
    /* Mode demo TIDAK mengirim WA sungguhan: antrean ditandai terkirim (simulasi) */
    kurasAntrean: function (maks) {
      var n = 0; CC.env.lock(function () { CC.env.db.all('ANTRIAN_NOTIF').forEach(function (r) { if (r.status === 'Antri' && n < (maks || 1) * 20) { n++; CC.env.db.update('ANTRIAN_NOTIF', r.id, { status: 'Terkirim', dikirim: CC.waktu(), percobaan: Number(r.percobaan || 0) + 1, respon: 'Simulasi mode demo (tidak dikirim ke Fonnte)' }); } }); });
      return { terkirim: n, gagal: 0, sisa: 0, demo: true };
    }
  };
  var NQ = 0;

  /* ---------- Data contoh agar dasbor bermakna ---------- */
  function seedDemo() {
    var d = muat();
    if (d.seeded) return;
    CC.env.lock(function () {
      CC.seed({ sandiAdmin: 'admin123', wajibGanti: false });
      var TA = CC.ta().aktif, Y = Number(TA.slice(0, 4));
      var depan = { L: ['Yohanes', 'Petrus', 'Maksimus', 'Fransiskus', 'Yosef', 'Antonius', 'Kornelis', 'Paulus', 'Stefanus', 'Gregorius', 'Rofinus', 'Yakobus'], P: ['Maria', 'Theresia', 'Yuliana', 'Agnes', 'Veronika', 'Elisabeth', 'Bernadeta', 'Katarina', 'Anastasia', 'Margareta', 'Florentina', 'Kristina'] };
      var belakang = ['Kelen', 'Hurint', 'Lamanepa', 'Boli', 'Tukan', 'Making', 'Ola', 'Koten', 'Witak', 'Sanga', 'Beda', 'Lein'];
      var desa = ['Kenotan', 'Lewobunga', 'Lamahala', 'Watanhura', 'Horowura', 'Nisakarang'], kerja = ['Petani', 'Nelayan', 'Wiraswasta', 'Guru', 'PNS', 'Ibu Rumah Tangga'];
      var wali = ['Maria Goreti Kelen, S.Pd.', 'Yosef Boli Tukan, S.Pd.', 'Agustina Hurint, S.Si.', 'Bernadus Ola, S.Pd.', 'Fransiska Making, S.Pd.', 'Paulus Lamanepa, S.Pd.', 'Elisabeth Witak, S.Pd.', 'Kristoforus Sanga, S.Pd.', 'Veronika Koten, S.Pd.'];
      var rombel = CC.env.db.all('ROMBEL').slice().sort(CC.urutRombel), n = 0, siswa = [];
      rombel.forEach(function (r, ri) {
        CC.env.db.update('ROMBEL', r.id, { wali_nama: wali[ri % wali.length], wali_nip: '19' + (75 + ri) + '0' + (1 + ri % 9) + '1220100' + (10 + ri) + '1001', wali_jk: ri % 2 ? 'L' : 'P' });
        var jml = 26 + (ri * 7) % 9;
        for (var i = 0; i < jml; i++) {
          var jk = (i + ri) % 5 < 2 ? 'L' : 'P', bl = belakang[(i * 3 + ri * 2) % 12], nm = depan[jk][(i * 5 + ri) % 12] + ' ' + bl; n++;
          var thn = Y - 18 + (r.tingkat === 'X' ? 2 : r.tingkat === 'XI' ? 1 : 0);
          siswa.push({ id: CC.id('S'), nis: String(2400 + n), nisn: '00' + (81230000 + n * 37), nama: nm.toUpperCase(), jk: jk, rombel_id: r.id, status: 'aktif',
            tgl_masuk: (Y - (r.tingkat === 'X' ? 0 : r.tingkat === 'XI' ? 1 : 2)) + '-07-14', tempat_lahir: 'Adonara', tgl_lahir: thn + '-' + CC.pad(1 + n % 12) + '-' + CC.pad(1 + n % 27), agama: n % 7 ? 'Katolik' : (n % 2 ? 'Islam' : 'Kristen'),
            kewarganegaraan: 'WNI', anak_ke: 1 + n % 4, sdr_kandung: 1 + n % 5, bahasa: 'Bahasa Indonesia', tinggal_dengan: 'Orang Tua', jarak: (1 + n % 7) + ' km',
            alamat: 'Desa ' + desa[n % desa.length] + ', Adonara Tengah', nama_ayah: (depan.L[(n + 3) % 12] + ' ' + bl).toUpperCase(), kerja_ayah: kerja[n % 5], nama_ibu: (depan.P[(n + 5) % 12] + ' ' + belakang[(n + 1) % 12]).toUpperCase(), kerja_ibu: kerja[(n + 2) % 6],
            hp_ortu: '08' + (12345000 + n * 7919), asal_sekolah: 'SMPN ' + (1 + n % 3) + ' Adonara Tengah', tinggi_ganjil: 150 + n % 20, berat_ganjil: 42 + n % 15, dibuat: CC.waktu() });
        }
      });
      CC.env.db.insert('SISWA', siswa);
      /* nilai semester 1 untuk tiga rombel pertama */
      var nilai = [];
      siswa.filter(function (s) { return s.rombel_id === rombel[0].id || s.rombel_id === rombel[1].id || s.rombel_id === rombel[3].id; }).forEach(function (s, i) {
        var o = {}; CC.MAPEL_SMA.forEach(function (m, j) { o[m] = 72 + ((i * 7 + j * 5) % 25); });
        nilai.push({ id: CC.idNilai(s.id, TA, '1'), siswa_id: s.id, ta: TA, semester: '1', nilai_json: JSON.stringify(o), sakit: i % 3, izin: i % 2, alpha: i % 5 === 0 ? 1 : 0,
          ekstra_json: JSON.stringify(i % 2 ? [{ nama: 'Pramuka', nilai: 'B', keterangan: 'Aktif' }] : [{ nama: 'Pramuka', nilai: 'A', keterangan: 'Sangat aktif' }, { nama: 'Paduan Suara', nilai: 'B', keterangan: '' }]), keputusan: '', diubah: CC.waktu() });
      });
      CC.env.db.insert('NILAI', nilai);
      /* rekap awal TA = siswa aktif sekarang (mutasi contoh ditambahkan di bawah) */
      CC.env.db.insert('REKAP_AWAL', rombel.map(function (r) {
        var isi = siswa.filter(function (s) { return s.rombel_id === r.id; }), l = isi.filter(function (s) { return s.jk === 'L'; }).length;
        return { id: CC.id('K'), ta: TA, rombel_id: r.id, l: l - (r === rombel[0] ? 1 : 0), p: isi.length - l + (r === rombel[4] ? 1 : 0) };
      }));
      /* akun contoh per peran */
      [['operator', 'Maria Tata Usaha', 'operator', '', 'operator123'], ['wali', 'Maria Goreti Kelen, S.Pd.', 'walikelas', rombel[0].id, 'wali1234'], ['bendahara', 'Herlina Elbethin Bte Toni', 'bendahara', '', 'bendahara123'], ['pustakawan', 'Lusia Peni Hurint, A.Md.', 'pustakawan', '', 'pustaka123']].forEach(function (u) {
        var salt = CC.env.uuid();
        CC.env.db.insert('USER', [{ id: CC.id('U'), username: u[0], nama: u[1], peran: u[2], rombel_id: u[3], hash: CC.env.hashPass(u[4], salt), salt: salt, aktif: '1', wajib_ganti: '0', dibuat: CC.waktu() }]);
      });
      seedKeuangan(TA, Y, siswa, rombel);
      var now = new Date();
      var sm = siswa.filter(function (x) { return x.rombel_id === rombel[0].id && x.jk === 'L'; })[0];
      CC.env.db.insert('SISWA', [{ id: 'S-klara', nis: '2399', nisn: '0081229999', nama: 'KLARA DONI', jk: 'P', rombel_id: rombel[4].id, status: 'pindah', tempat_lahir: 'Larantuka', tgl_lahir: '2008-03-02', agama: 'Katolik', dibuat: CC.waktu() }]);
      CC.env.db.insert('MUTASI', [
        { id: CC.id('M'), ta: TA, tipe: 'masuk', no_urut: 1, tanggal: Y + '-08-04', siswa_id: sm.id, nama: sm.nama, jk: sm.jk, nis: sm.nis, rombel: rombel[0].nama, asal_sekolah: 'SMAN 1 Larantuka', asal_nis: '1187', asal_kelas: 'X-2', tgl_setuju: Y + '-08-01', no_setuju: '421.3/115/SMA.1/' + Y, dibuat: CC.waktu() },
        { id: CC.id('M'), ta: TA, tipe: 'keluar', no_urut: 1, tanggal: Y + '-10-11', siswa_id: 'S-klara', nama: 'KLARA DONI', jk: 'P', nis: '2399', rombel: rombel[4].nama, no_surat_pindah: '421.3/201/SMA.1/' + Y, ket_pindah: 'Ikut orang tua ke Kupang (SMAN 3 Kupang)', dibuat: CC.waktu() }
      ]);
      seedDispensasi(TA, Y, siswa, rombel);
      seedPerpus(siswa);
      var ctx = { user: { id: '-', nama: 'Sistem' } };
      CC.audit(ctx, 'demo.seed', 'Data contoh mode demo dibuat');
      muat().seeded = true;
    });
  }
  /* Keuangan: tarif TA aktif + pembayaran SPP/komite yang tercatat sebagai transaksi kuitansi */
  function seedKeuangan(TA, Y, siswa, rombel) {
    var db = CC.env.db, hari = CC.tanggal(), tingkat = {}; rombel.forEach(function (r) { tingkat[r.id] = r.tingkat; });
    var tarif = [
      { id: 'F-spp', ta: TA, nama: 'SPP', kategori: 'SPP', nominal: 150000, jatuh_tempo: '', bulanan: '1', aktif: '1', tingkat: '' },
      { id: 'F-komite', ta: TA, nama: 'Uang Komite', kategori: 'Komite', nominal: 600000, jatuh_tempo: Y + '-09-30', bulanan: '0', aktif: '1', tingkat: '' },
      { id: 'F-ujian', ta: TA, nama: 'Ujian Semester Ganjil', kategori: 'Ujian', nominal: 125000, jatuh_tempo: Y + '-11-30', bulanan: '0', aktif: '1', tingkat: '' },
      { id: 'F-kartu', ta: TA, nama: 'Kartu Pelajar', kategori: 'Lainnya', nominal: 25000, jatuh_tempo: Y + '-08-31', bulanan: '0', aktif: '1', tingkat: 'X' },
      { id: 'F-spp-lalu', ta: (Y - 1) + '/' + Y, nama: 'SPP', kategori: 'SPP', nominal: 140000, jatuh_tempo: '', bulanan: '1', aktif: '1', tingkat: '' }
    ];
    db.insert('TARIF', tarif);
    var jatuh = CC.bulanJatuh(TA, hari), urut = {}, trx = [], bayar = [];
    function tglDalam(bulan, i) { var t = CC.kunciBulan(TA, bulan) + '-' + CC.pad(3 + i % 22); return t > hari ? hari : t; }
    function catat(s, tgl, items, metode) {
      var bln = tgl.slice(0, 7), no = 'KW/' + bln.replace('-', '/') + '/' + ('000' + (urut[bln] = (urut[bln] || 0) + 1)).slice(-4), total = 0, id = CC.id('T');
      items.forEach(function (it) { total += it.nominal; bayar.push({ id: CC.id('B'), siswa_id: s.id, ta: TA, bulan: it.bulan, nominal: it.nominal, trx_id: id, tanggal: tgl, tarif_id: it.tarif_id }); });
      var diterima = metode === 'Tunai' ? Math.ceil(total / 50000) * 50000 : total;
      trx.push({ id: id, no_kuitansi: no, tanggal: tgl, siswa_id: s.id, nama: s.nama, rombel: (rombel.filter(function (r) { return r.id === s.rombel_id; })[0] || {}).nama, items_json: JSON.stringify(items), total: total,
        diterima: diterima, kembalian: diterima - total, kurang: 0, metode: metode, catatan: '', kasir_id: '-', kasir_nama: 'Herlina Elbethin Bte Toni', batal: '0', batal_alasan: '' });
    }
    siswa.forEach(function (s, i) {
      var lunas = jatuh.length - (i % 7 === 0 ? 3 : i % 5 === 0 ? 1 : 0), metode = i % 6 === 0 ? 'Transfer' : i % 11 === 0 ? 'QRIS' : 'Tunai';
      for (var k = 0; k < lunas; k += 2) {
        var grup = jatuh.slice(k, Math.min(lunas, k + 2)), items = grup.map(function (b) { return { tarif_id: 'F-spp', nama: 'SPP', bulan: b, label: 'SPP ' + CC.NAMA_BULAN[b] + ' ' + CC.tahunBulan(TA, b), nominal: 150000 }; });
        if (k === 2 && i % 4 !== 3) items.push({ tarif_id: 'F-komite', nama: 'Uang Komite', bulan: '', label: 'Uang Komite' + (i % 9 === 0 ? ' (sebagian)' : ''), nominal: i % 9 === 0 ? 300000 : 600000 });
        if (k === 0 && tingkat[s.rombel_id] === 'X') items.push({ tarif_id: 'F-kartu', nama: 'Kartu Pelajar', bulan: '', label: 'Kartu Pelajar', nominal: 25000 });
        catat(s, tglDalam(grup[grup.length - 1], i), items, metode);
      }
    });
    db.insert('TRANSAKSI', trx); db.insert('SPP_BAYAR', bayar);
    /* Pengeluaran contoh (v2.4): kategori bawaan + beberapa bukti bulan ini & bulan lalu */
    var kat = CC.KATEGORI_KELUAR_BAWAAN.map(function (n, i) { return { id: 'KK-' + (i + 1), nama: n, aktif: '1', urut: i, guru: CC.KATEGORI_GURU_RE.test(n) ? '1' : '0' }; });
    db.insert('KATEGORI_KELUAR', kat);
    var kini = CC.env.now(), keluar = [], urutK = {};
    [[0, 2, 'Beli kertas HVS 5 rim & tinta printer', 'Toko Sinar Jaya', 425000], [1, 4, 'Tagihan listrik PLN', 'PLN ULP Waiwerang', 780000], [3, 6, 'Perbaikan kunci pintu kelas XI-F2', 'Bapak Kornelis', 150000],
     [4, 9, 'Snack rapat komite', 'Kantin Mama Ina', 360000], [5, 12, 'Lomba pidato tingkat kabupaten', 'Panitia lomba', 250000], [2, 15, 'Transport guru pendamping', 'Yosef Boli Tukan, S.Pd.', 200000],
     [0, 35, 'Map & spidol ujian', 'Toko Sinar Jaya', 185000], [1, 38, 'Tagihan internet sekolah', 'Telkom Indihome', 450000]].forEach(function (k, i) {
      var t = CC.tanggal(new Date(kini.getTime() - k[1] * 864e5)), awal = 'KLR/' + t.slice(0, 4) + '/' + t.slice(5, 7) + '/';
      keluar.push({ id: 'KLR-' + i, no_bukti: awal + ('000' + (urutK[awal] = (urutK[awal] || 0) + 1)).slice(-4), tanggal: t, kategori_id: kat[k[0]].id, kategori: kat[k[0]].nama, uraian: k[2], penerima: k[3], jumlah: k[4],
        metode: i % 3 === 1 ? 'Transfer' : 'Tunai', catatan: '', kasir_id: '-', kasir_nama: 'Herlina Elbethin Bte Toni', batal: '0', batal_alasan: '', dibuat: t + ' 09:00:00',
        rincian_json: k[0] === 2 ? JSON.stringify([{ nama: 'Yosef Boli Tukan, S.Pd.', nip: '', jumlah: 100000 }, { nama: 'Maria Goreti Kelen, S.Pd.', nip: '197501122010010001', jumlah: 100000 }]) : '' });
      if (k[0] === 2) keluar[keluar.length - 1].penerima = 'Yosef Boli Tukan, S.Pd. dkk. (2 orang)';
    });
    keluar.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal); });
    var ul = {}; keluar.forEach(function (x) { var aw = x.no_bukti.slice(0, 12); x.no_bukti = aw + ('000' + (ul[aw] = (ul[aw] || 0) + 1)).slice(-4); });
    db.insert('PENGELUARAN', keluar);
    CC.setCfg('notif', { wa_aktif: true });            // demo: WA aktif agar alur antrean terlihat (pengiriman disimulasikan)
  }
  /* Dispensasi & beasiswa (v2.5): No. KK, saudara kandung, beberapa penerima */
  function seedDispensasi(TA, Y, siswa, rombel) {
    var db = CC.env.db, tk = {}; rombel.forEach(function (r) { tk[r.id] = r.tingkat; });
    siswa.forEach(function (s, i) { db.update('SISWA', s.id, { no_kk: '530618' + String(1000000000 + i * 7919).slice(-10) }); });
    var kr = {}; db.all('KRITERIA_DISP').forEach(function (k) { kr[k.jenis] = k; });
    var x = siswa.filter(function (s) { return tk[s.rombel_id] === 'X'; }), xii = siswa.filter(function (s) { return tk[s.rombel_id] === 'XII'; }), xi = siswa.filter(function (s) { return tk[s.rombel_id] === 'XI'; });
    /* kakak (XII) & adik (X) satu KK; kakak sudah menerima keringanan saudara → adik akan diblokir */
    var kakak = xii[2], adik = x[5], kk1 = db.get('SISWA', kakak.id).no_kk;
    db.update('SISWA', adik.id, { no_kk: kk1, nama_ayah: kakak.nama_ayah, nama_ibu: kakak.nama_ibu });
    /* Klara (pindah) memegang hak saudara; adiknya di XI bisa menerima lewat "Pindahkan hak" */
    var adik2 = xi[4]; db.update('SISWA', 'S-klara', { no_kk: db.get('SISWA', adik2.id).no_kk, nama_ayah: adik2.nama_ayah, nama_ibu: adik2.nama_ibu });
    var tSpp = { id: 'F-spp', nama: 'SPP' }, tKom = { id: 'F-komite', nama: 'Uang Komite' }, tUj = { id: 'F-ujian', nama: 'Ujian Semester Ganjil' };
    var buat = function (s, k, tarif, mulai, sk, cat) {
      if (!k) return;
      var r = db.get('SISWA', s.id) || s;
      return { id: CC.id('DS'), siswa_id: s.id, siswa_nama: r.nama, kriteria_id: k.id, kriteria_nama: k.nama, jenis: k.jenis, tipe: k.tipe, nilai: k.nilai, satu_keluarga: k.satu_keluarga, tarif_json: JSON.stringify(tarif),
        mulai: mulai, sampai: '', no_sk: sk, lampiran: '', catatan: cat || '', status: 'aktif', keluarga: CC.kunciKeluarga(r), dibuat: CC.waktu(), oleh: 'Herlina Elbethin Bte Toni', diubah: CC.waktu(), akhir_alasan: '', pindah_dari: '' };
    };
    var rows = [
      buat(siswa[0], kr.yatim, [tSpp, tKom, tUj], Y + '-10-01', '421.3/045/SMA.1/' + Y, 'Ayah meninggal Sept ' + Y),
      buat(x[1], kr.akademik, [tSpp], Y + '-07-01', '421.3/031/SMA.1/' + Y, 'Juara 1 OSN Kabupaten'),
      buat(xi[7], kr.non_akademik, [tSpp, tUj], Y + '-08-01', '421.3/038/SMA.1/' + Y, 'Juara 2 lomba paduan suara'),
      buat(kakak, kr.saudara, [tSpp], Y + '-07-01', '421.3/032/SMA.1/' + Y, 'Adik juga bersekolah di sini'),
      buat({ id: 'S-klara' }, kr.saudara, [tSpp], Y + '-07-01', '421.3/033/SMA.1/' + Y, '')
    ].filter(Boolean);
    db.insert('DISPENSASI', rows);
  }
  /* Perpustakaan: katalog, guru/staf, peminjaman (aktif, terlambat, selesai) */
  function seedPerpus(siswa) {
    var db = CC.env.db, kini = new Date(), hr = function (n) { return CC.tanggal(new Date(kini.getTime() + n * 864e5)); };
    var data = [['Laskar Pelangi', 'Andrea Hirata', 'Bentang Pustaka', 2005, 'Fiksi'], ['Bumi Manusia', 'Pramoedya Ananta Toer', 'Lentera Dipantara', 1980, 'Fiksi'], ['Negeri 5 Menara', 'Ahmad Fuadi', 'Gramedia', 2009, 'Fiksi'],
      ['Ronggeng Dukuh Paruk', 'Ahmad Tohari', 'Gramedia', 1982, 'Fiksi'], ['Cantik Itu Luka', 'Eka Kurniawan', 'Gramedia', 2002, 'Fiksi'], ['Pulang', 'Leila S. Chudori', 'KPG', 2012, 'Fiksi'], ['Ayat-Ayat Cinta', 'Habiburrahman El Shirazy', 'Republika', 2004, 'Fiksi'],
      ['Matematika SMA Kelas X', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Pelajaran'], ['Matematika SMA Kelas XI', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Pelajaran'], ['Matematika SMA Kelas XII', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2023, 'Pelajaran'],
      ['Fisika SMA Kelas XI', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Pelajaran'], ['Kimia SMA Kelas XI', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Pelajaran'], ['Biologi SMA Kelas XI', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Pelajaran'],
      ['Bahasa Indonesia Tingkat Lanjut', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Bahasa'], ['English for Change XI', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2022, 'Bahasa'], ['Sejarah Indonesia', 'Tim Kemendikbudristek', 'Kemendikbudristek', 2021, 'Sejarah'],
      ['Sapiens', 'Yuval Noah Harari', 'KPG', 2017, 'Nonfiksi'], ['Filosofi Teras', 'Henry Manampiring', 'Kompas', 2018, 'Nonfiksi'], ['Atomic Habits', 'James Clear', 'Gramedia', 2019, 'Nonfiksi'], ['Kosmos', 'Carl Sagan', 'KPG', 2016, 'Sains'],
      ['Kamus Besar Bahasa Indonesia', 'Badan Bahasa', 'Balai Pustaka', 2016, 'Referensi'], ['Atlas Indonesia & Dunia', 'Tim Penyusun', 'Erlangga', 2020, 'Referensi'], ['Ensiklopedia Sains', 'Tim Penyusun', 'Lentera Abadi', 2015, 'Referensi'],
      ['Kitab Suci Katolik', 'LAI', 'Lembaga Alkitab Indonesia', 2019, 'Agama'], ['Sejarah Flores', 'Karel Steenbrink', 'Ledalero', 2014, 'Sejarah'], ['Majalah Bobo Edisi Khusus', 'Redaksi', 'Gramedia Majalah', 2024, 'Majalah']];
    var buku = data.map(function (d, i) { return { id: 'K-' + (i + 1), kode: 'B' + ('000' + (i + 1)).slice(-4), judul: d[0], pengarang: d[1], penerbit: d[2], tahun: d[3], kategori: d[4], rak: String.fromCharCode(65 + i % 5) + '-' + (1 + i % 4), total: d[4] === 'Pelajaran' ? 30 : d[4] === 'Referensi' ? 2 : 3 + i % 4, tersedia: 0 }; });
    db.insert('BUKU', buku);
    var guru = [['Maria Goreti Kelen, S.Pd.', 'Guru', 'Wali Kelas X', 'P'], ['Yosef Boli Tukan, S.Pd.', 'Guru', 'Guru Matematika', 'L'], ['Agustina Hurint, S.Si.', 'Guru', 'Guru Biologi', 'P'], ['Bernadus Ola, S.Pd.', 'Guru', 'Guru Sejarah', 'L'],
      ['Fransiska Making, S.Pd.', 'Guru', 'Guru Bahasa Inggris', 'P'], ['Maria Tata Usaha', 'Staf', 'Operator TU', 'P'], ['Kornelis Sanga', 'Staf', 'Penjaga Sekolah', 'L']];
    db.insert('ANGGOTA', guru.map(function (g, i) { return { id: 'G-' + (i + 1), nip: i < 5 ? '1980' + (10 + i) + '0120100' + (10 + i) + '100' + i : '', nama: g[0], kategori: g[1], jabatan: g[2], jk: g[3], hp: '0813' + (5550100 + i * 37), aktif: '1' }; }));
    var pinjam = [];
    for (var i = 0; i < 46; i++) {
      var s = i % 9 === 8 ? { id: 'G-' + (1 + i % 7), nama: guru[i % 7][0], tipe: guru[i % 7][1].toLowerCase() } : { id: siswa[(i * 17) % siswa.length].id, nama: siswa[(i * 17) % siswa.length].nama, tipe: 'siswa' };
      var b = buku[(i * 7) % buku.length], mulai = -(2 + (i * 5) % 150), selesai = i % 4 !== 0 && i > 6;
      var jt = CC.tanggal(new Date(kini.getTime() + (mulai + 7) * 864e5));
      pinjam.push({ id: 'P-' + (i + 1), anggota_tipe: s.tipe, anggota_id: s.id, anggota_nama: s.nama, buku_id: b.id, buku_judul: b.judul, tgl_pinjam: hr(mulai), jatuh_tempo: jt,
        tgl_kembali: selesai ? hr(mulai + 4 + i % 6) : '', status: selesai ? 'Dikembalikan' : 'Dipinjam', denda: 0 });
    }
    db.insert('PINJAM', pinjam);
    CC.sinkronStok_(buku.map(function (b) { return b.id; }));
  }
  /* Rapor (v2.1): pengampu, guru mapel, nilai SLM sebagian terisi agar dasbor rapor bermakna */
  function seedRapor() {
    var d = muat();
    if (d.seedRapor || !d.seeded) return;
    CC.env.lock(function () {
      var db = CC.env.db, TA = CC.ta().aktif, rombel = db.all('ROMBEL').slice().sort(CC.urutRombel), kini = new Date();
      var batas = new Date(kini.getTime() + 12 * 864e5);
      CC.setCfg('rapor', Object.assign({}, CC.RAPOR_BAWAAN, { semester: '1', batas_input: CC.tanggal(batas), slm_bawaan: 4 }));
      var guru = [['guru', 'Agustinus Making, S.Pd.'], ['guru2', 'Regina Lamanepa, S.Pd.'], ['guru3', 'Kornelis Boli Tukan, S.Si.'], ['guru4', 'Theresia Hurint, S.Pd.'], ['guru5', 'Stefanus Ola Koten, S.Pd.']].map(function (g) {
        var ada = db.all('USER').filter(function (u) { return u.username === g[0]; })[0]; if (ada) return ada.id;
        var salt = CC.env.uuid(), id = CC.id('U');
        db.insert('USER', [{ id: id, username: g[0], nama: g[1], peran: 'guru', rombel_id: '', hash: CC.env.hashPass('guru1234', salt), salt: salt, aktif: '1', wajib_ganti: '0', dibuat: CC.waktu() }]);
        return id;
      });
      var wali = (db.all('USER').filter(function (u) { return u.username === 'wali'; })[0] || {}).id || '';
      var dipakai = [rombel[0], rombel[1], rombel[3]].filter(Boolean), pg = [];
      dipakai.forEach(function (r) {
        CC.rombelPublik(r).mapel.forEach(function (m, i) {
          var g = m === 'Matematika' ? guru[0] : m === 'Bahasa Indonesia' && wali ? wali : guru[1 + i % 4];
          pg.push({ id: CC.id('RM'), ta: TA, semester: '1', rombel_id: r.id, mapel: m, guru_id: g, jumlah_slm: m === 'Matematika' ? 5 : 3 + i % 3, status: 'terbuka', diubah: CC.waktu(), final_oleh: '', urut: i });
        });
      });
      db.insert('RAPOR_MAPEL', pg);
      var auditAsli = CC.audit; CC.audit = function () { };
      var ctx = { user: { id: '-', nama: 'Sistem', peran: 'admin' } };
      pg.forEach(function (p, k) {
        var ri = dipakai.indexOf(dipakai.filter(function (r) { return r.id === p.rombel_id; })[0]), mi = Number(p.urut);
        var porsi = ri === 0 ? (mi < 12 ? 1 : mi === 12 ? 0.55 : 0) : ri === 1 ? (mi < 6 ? 1 : mi < 9 ? 0.4 : 0) : (mi < 3 ? 1 : 0);
        if (p.mapel === 'Matematika' && ri === 1) porsi = 0.5;
        if (!porsi) return;
        var siswa = db.all('SISWA').filter(function (s) { return s.rombel_id === p.rombel_id && CC.siswaAktif(s); }).sort(CC.urutNama);
        var n = Math.round(siswa.length * porsi), baris = siswa.slice(0, n).map(function (s, i) {
          var dasar = 68 + (i * 7 + mi * 5 + ri * 3) % 26, slm = [];
          for (var j = 0; j < p.jumlah_slm; j++) slm.push({ s: Math.min(100, dasar + (i + j * 3) % 9), tgs: Math.min(100, dasar + 4 + (i * 2 + j) % 8) });
          return { siswa_id: s.id, slm: slm, asts: Math.min(100, dasar + (i % 7) - 2), asas: porsi === 1 ? Math.min(100, dasar + (i % 5)) : '' };
        });
        CC.A['rapor.nilai.simpan'].fn(ctx, { id: p.id, baris: baris });
        if (ri === 0 && mi < 4) db.update('RAPOR_MAPEL', p.id, { status: 'final', final_oleh: 'Guru pengampu · ' + CC.waktu() });
      });
      var catatan = ['Pertahankan semangat belajarmu dan terus tingkatkan prestasi.', 'Tingkatkan kedisiplinan dan keaktifan di kelas.', 'Sangat baik dalam kerja sama kelompok; teruskan.'];
      db.all('NILAI').forEach(function (n, i) { var s = db.get('SISWA', n.siswa_id); if (s && rombel[0] && s.rombel_id === rombel[0].id && n.ta === TA && String(n.semester) === '1') db.update('NILAI', n.id, { catatan_wali: catatan[i % 3] }); });
      CC.audit = auditAsli;
      muat().seedRapor = true;
    });
  }
  seedDemo();
  seedRapor();

  /* ---------- Tiruan doPost ---------- */
  function jalankan(req) { return CC.handle({ action: req.action, token: req.token, payload: req.payload || {} }); }
  function proses(req) {
    var t0 = performance.now(), res; NQ = 0;
    req = JSON.parse(JSON.stringify(req));
    if (req.action === 'batch') {
      res = { ok: true, data: ((req.payload && req.payload.calls) || []).slice(0, 10).map(function (c) {
        var a = CC.A[c.action];
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
        return jalankan({ action: c.action, token: req.token, payload: c.payload });
      }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah; if (sesudah) delete req.payload._sesudah;
      res = jalankan(req);
      if (res.ok && sesudah) {
        var token = res.tokenBaru || (res.data && res.data.token) || req.token;
        res.sesudah = sesudah.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; return !a || a.tulis ? { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } } : jalankan({ action: c[0], token: token, payload: c[1] }); });
      }
    }
    res.ms = Math.round(performance.now() - t0); res.v = CC.VERSI;
    if (NQ > 0) res.nq = NQ;
    return JSON.parse(JSON.stringify(res));
  }
  return {
    LATENSI: null,                                     // uji: set angka ms untuk meniru GAS produksi
    post: function (req, o) {
      var self = this, l = self.LATENSI != null ? self.LATENSI : 84 + Math.random() * 56;
      self.jumlah = (self.jumlah || 0) + 1; (self.log = self.log || []).push((o && o.diam ? '~' : '') + (req.action === 'batch' ? 'batch:' + req.payload.calls.map(function (c) { return c.action; }).join(',') : req.action));
      return new Promise(function (ok) { setTimeout(function () { ok(proses(req)); }, l); });
    },
    reset: function () { LS.del(KUNCI); db = null; seedDemo(); seedRapor(); }
  };
})();
