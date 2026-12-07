/* ==========================================================================
   AKSARA — Halaman Tahap 5: Migrasi Data Lama (admin)
   Berkas cadangan JSON dari 4 aplikasi lama dibaca DI PERAMBAN (tidak diubah),
   dikenali otomatis, foto base64 besar dibuang, lalu dikirim ke server untuk
   dipindai (uji coba) dan dijalankan (upsert idempoten, aman diulang).
   ========================================================================== */
aksiBaca('migrasi.log');

var SUMBER_MIGRASI = [
  { k: 'induk', judul: 'Buku Induk Siswa', ikon: 'users', ket: 'Biodata siswa, wali kelas, nilai & absensi semester 1–2', berkas: 'aplikasi_buku_induk_siswa_digital → Cadangkan / Ekspor JSON' },
  { k: 'mutasi', judul: 'Buku Mutasi Siswa', ikon: 'swap', ket: 'Siswa masuk/keluar per tahun ajaran dan jumlah awal per kelas', berkas: 'aplikasi buku mutasi siswa → Backup JSON' },
  { k: 'spp', judul: 'Aplikasi SPP', ikon: 'cash', ket: 'Profil sekolah, jenis biaya, status SPP per bulan, riwayat transaksi', berkas: 'aplikasi_spp_sekolah → Backup data' },
  { k: 'perpus', judul: 'Perpustakaan', ikon: 'library', ket: 'Katalog buku, anggota guru/staf, riwayat peminjaman', berkas: 'aplikasi_perpustakaan → Ekspor data JSON' }
];
var MIG = { paket: {}, info: {}, laporan: null, ta_spp: '' };

/* Kenali jenis berkas dari kunci isinya (boleh terbungkus satu tingkat) */
function kenaliCadangan(o) {
  if (!o || typeof o !== 'object') return null;
  var buka = [o].concat(Object.keys(o).map(function (k) { return o[k]; }).filter(function (v) { return v && typeof v === 'object' && !Array.isArray(v); }));
  for (var i = 0; i < buka.length; i++) {
    var x = buka[i];
    if (Array.isArray(x.dataSiswa)) return { k: 'induk', d: x };
    if (x.dataPerTahun) return { k: 'mutasi', d: x };
    if (Array.isArray(x.students) && (x.feeCategories || x.transactions || x.schoolInfo)) return { k: 'spp', d: x };
    if (Array.isArray(x.books) || Array.isArray(x.loans)) return { k: 'perpus', d: x };
  }
  return null;
}
function ringkasCadangan(k, d) {
  if (k === 'induk') { var f = (d.dataSiswa || []).filter(function (s) { return s.foto && String(s.foto).length > 200; }).length; return (d.dataSiswa || []).length + ' siswa · ' + Object.keys((d.sekolah || {}).dataWaliKelas || {}).length + ' wali kelas' + (f ? ' · ' + f + ' foto dilewati' : ''); }
  if (k === 'mutasi') { var ta = Object.keys(d.dataPerTahun || {}), n = ta.reduce(function (a, t) { return a + ((d.dataPerTahun[t] || {}).siswaMutasi || []).length; }, 0); return ta.length + ' tahun ajaran · ' + n + ' catatan mutasi'; }
  if (k === 'spp') return (d.students || []).length + ' siswa · ' + (d.feeCategories || []).length + ' jenis biaya · ' + (d.transactions || []).length + ' transaksi';
  return (d.books || []).length + ' buku · ' + (d.members || []).length + ' anggota · ' + (d.loans || []).length + ' peminjaman';
}
/* Buang data berat yang tidak dipindahkan (foto base64, akun admin lama) */
function rampingkan(k, d) {
  d = JSON.parse(JSON.stringify(d));
  if (k === 'induk') { var n = 0; (d.dataSiswa || []).forEach(function (s) { if (s.foto) { if (String(s.foto).length > 200) n++; delete s.foto; } }); d.fotoDilewati = n; if (d.sekolah) { delete d.sekolah.logo; delete d.sekolah.headerKop; } delete d.adminProfile; }
  if (k === 'mutasi') delete d.admin;
  if (k === 'perpus') { d.admins = !!d.admins; if (d.schoolData) delete d.schoolData.logo; }
  if (k === 'spp' && d.schoolInfo) delete d.schoolInfo.logo;
  return d;
}

Router.daftar('migrasi', {
  judul: 'Migrasi Data Lama', kerangka: 'tabel',
  muat: function () { return [['migrasi.log', {}]]; },
  render: function (ctx) {
    return Q('migrasi.log', {}).then(function (log) {
      if (ctx.basi()) return;
      MIG.ta_spp = MIG.ta_spp || Sesi.boot.ta.aktif;
      var ada = Object.keys(MIG.paket).length;
      ctx.el.innerHTML = '<div class="catatan-peran">' + ikon('info') + '<span>Pindahkan data dari 4 aplikasi lama. Berkas lama hanya dibaca, tidak diubah. Data yang sudah ada di AKSARA tidak ditimpa; migrasi aman dijalankan berulang (misalnya sekali lagi sesaat sebelum aplikasi lama berhenti dipakai).</span></div>' +
        '<div class="grid-tiga">' + SUMBER_MIGRASI.map(function (s) {
          var info = MIG.info[s.k];
          return '<div class="kartu kartu-migrasi' + (info ? ' siap' : '') + '"><div class="kartu-kepala"><h3>' + ikon(s.ikon) + ' ' + esc(s.judul) + '</h3>' + (info ? UI.lencana('Siap', 'hijau') : '') + '</div><p class="redup kecil">' + esc(s.ket) + '</p>' +
            (info ? '<p><b>' + esc(info.nama) + '</b><small class="blok">' + esc(info.ringkas) + '</small></p><button class="tautan" data-lepas="' + s.k + '">Lepas berkas</button>' : '<p class="kecil">Berkas: <i>' + esc(s.berkas) + '</i></p>') + '</div>';
        }).join('') + '</div>' +
        '<div class="kartu"><div class="bilah-alat"><div class="kiri"><button class="btn sekunder" data-pilih>' + ikon('upload') + 'Pilih berkas JSON…</button>' +
        (MIG.paket.spp ? '<label class="fld-inline">Status SPP lama dicatat ke TA <select id="ta-spp" class="pilih-kecil">' + opsiTA(MIG.ta_spp) + '</select></label>' : '') + '</div>' +
        '<div class="kanan"><button class="btn sekunder" data-pindai' + (ada ? '' : ' disabled') + '>' + ikon('search') + '1. Pindai (uji coba)</button><button class="btn utama" data-jalan' + (MIG.laporan && !MIG.laporan.jalan ? '' : ' disabled') + '>' + ikon('check') + '2. Jalankan migrasi</button></div></div>' +
        '<p class="redup kecil">Bisa memilih beberapa berkas sekaligus. Jenis berkas dikenali otomatis. Urutan terbaik: Buku Induk → Mutasi → SPP → Perpustakaan (dikerjakan otomatis dalam urutan ini).</p>' +
        '<div id="laporan-migrasi">' + (MIG.laporan ? tabelLaporanMigrasi(MIG.laporan) : '') + '</div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Riwayat migrasi</h3></div>' + tabel([{ judul: 'Waktu' }, { judul: 'Sumber' }, { judul: 'Baris baru', kelas: 'angka' }, { judul: 'Rincian' }],
          log.map(function (l) { var c = {}; try { c = JSON.parse(l.catatan); } catch (e) { } return '<tr><td class="nowrap">' + esc(l.waktu) + '</td><td>' + esc(l.sumber) + '</td><td class="angka">' + esc(l.jumlah) + '</td><td><small>' + esc(Object.keys(c.baru || {}).map(function (k) { return k + ' ' + c.baru[k]; }).join(', ')) + '</small></td></tr>'; }), 'Belum pernah migrasi') + '</div>';

      ctx.on('click', '[data-pilih]', function () {
        var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.multiple = true;
        i.onchange = function () {
          Promise.all(Array.prototype.map.call(i.files, function (f) {
            return f.text().then(function (t) {
              var o; try { o = JSON.parse(t); } catch (e) { throw new Error(f.name + ' bukan berkas JSON yang valid.'); }
              var j = kenaliCadangan(o); if (!j) throw new Error(f.name + ' tidak dikenali sebagai cadangan salah satu dari 4 aplikasi.');
              MIG.info[j.k] = { nama: f.name, ringkas: ringkasCadangan(j.k, j.d) }; MIG.paket[j.k] = rampingkan(j.k, j.d);
            });
          })).then(function () { MIG.laporan = null; UI.toast(i.files.length + ' berkas dibaca.'); Router.muatUlang(); }, function (er) { UI.galat(er); Router.muatUlang(); });
        };
        i.click();
      });
      ctx.on('click', '[data-lepas]', function (e, b) { delete MIG.paket[b.dataset.lepas]; delete MIG.info[b.dataset.lepas]; MIG.laporan = null; Router.muatUlang(); });
      ctx.on('change', '#ta-spp', function (e, s) { MIG.ta_spp = s.value; MIG.laporan = null; Router.muatUlang(); });
      var kirim = function (aksi, b) {
        b.disabled = true; b.classList.add('memuat');
        var p = Object.assign({ ta_spp: MIG.ta_spp }, MIG.paket);
        return T(aksi, p, { batasMs: 300000, tanpaInval: aksi === 'migrasi.pindai' }).then(function (r) {
          MIG.laporan = r;
          if (r.jalan) { UI.toast('Migrasi selesai. Data lama sudah masuk AKSARA.'); Data.hapusSemua(); segarkanBoot(); }
          else UI.toast('Pindai selesai. Periksa angka di bawah, lalu jalankan migrasi.');
          Router.muatUlang();
        }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      };
      ctx.on('click', '[data-pindai]', function (e, b) { kirim('migrasi.pindai', b); });
      ctx.on('click', '[data-jalan]', function (e, b) {
        UI.konfirmasi('Jalankan migrasi', 'Data akan ditulis ke database AKSARA. Disarankan membuat cadangan dulu di menu Backup & Audit. Lanjutkan?', 'Jalankan').then(function (ya) { if (ya) kirim('migrasi.jalankan', b); });
      });
    });
  }
});
function tabelLaporanMigrasi(r) {
  var nama = { induk: 'Buku Induk', mutasi: 'Buku Mutasi', spp: 'SPP', perpus: 'Perpustakaan' };
  var baris = [];
  Object.keys(r.laporan).forEach(function (s) {
    var l = r.laporan[s], tabelS = {};
    ['baru', 'ubah', 'lewati'].forEach(function (j) { Object.keys(l[j]).forEach(function (t) { tabelS[t] = tabelS[t] || { baru: 0, ubah: 0, lewati: 0 }; tabelS[t][j] = l[j][t]; }); });
    Object.keys(tabelS).forEach(function (t, i) { baris.push('<tr><td>' + (i ? '' : '<b>' + esc(nama[s] || s) + '</b>') + '</td><td>' + esc(t) + '</td><td class="angka">' + tabelS[t].baru + '</td><td class="angka">' + tabelS[t].ubah + '</td><td class="angka">' + tabelS[t].lewati + '</td></tr>'); });
    l.catatan.forEach(function (c) { baris.push('<tr><td></td><td colspan="4"><small>' + ikon('info') + ' ' + esc(c) + '</small></td></tr>'); });
  });
  return '<h3>' + (r.jalan ? '✅ Hasil migrasi' : '🔍 Hasil pindai (belum ada yang ditulis)') + '</h3>' +
    tabel([{ judul: 'Sumber' }, { judul: 'Tabel' }, { judul: r.jalan ? 'Ditambah' : 'Akan ditambah', kelas: 'angka' }, { judul: r.jalan ? 'Dilengkapi' : 'Akan dilengkapi', kelas: 'angka' }, { judul: 'Sudah ada / dilewati', kelas: 'angka' }], baris, 'Tidak ada data');
}
