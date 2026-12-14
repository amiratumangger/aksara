/* ==========================================================================
   AKSARA — Halaman Tahap 3 (Keuangan): Loket SPP, Jurnal Kas, Tunggakan & WA,
   Tarif Biaya. Satu loket untuk SPP bulanan dan biaya sekali bayar, kuitansi
   bernomor, jurnal harian, tunggakan, dan pengingat WhatsApp lewat antrean.
   ========================================================================== */
aksiBaca('disp.list disp.kriteria.list disp.rekap disp.cek keluar.list keluar.kategori.list keluar.guru.list tarif.list spp.siswa trx.list tunggakan.list notif.pengaturan notif.antrean struk.get struk.riwayat');

var METODE = ['Tunai', 'Transfer', 'QRIS'];
function namaBulanTA(ta, b) { var a = String(ta).split('/'); return BULAN[b - 1] + ' ' + (b >= 7 ? a[0] : a[1]); }
function bulanTA() { return [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6]; }
function opsiTA(pilih) { return Sesi.boot.ta.daftar.map(function (t) { return '<option' + (t === pilih ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
function adminKah() { return Sesi.boot.me.peran === 'admin'; }

/* Terbilang rupiah (untuk kuitansi) */
function terbilang(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  var s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  var f = function (x) {
    if (x < 12) return s[x];
    if (x < 20) return f(x - 10) + ' belas';
    if (x < 100) return f(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + f(x % 10) : '');
    if (x < 200) return 'seratus' + (x - 100 ? ' ' + f(x - 100) : '');
    if (x < 1000) return f(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + f(x % 100) : '');
    if (x < 2000) return 'seribu' + (x - 1000 ? ' ' + f(x - 1000) : '');
    if (x < 1e6) return f(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + f(x % 1000) : '');
    if (x < 1e9) return f(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + f(x % 1e6) : '');
    return f(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + f(x % 1e9) : '');
  };
  var h = n === 0 ? 'nol' : f(n);
  return (h.charAt(0).toUpperCase() + h.slice(1) + ' rupiah').replace(/\s+/g, ' ');
}
function angkaDari(v) { return Math.round(Number(String(v || '').replace(/[^\d]/g, '')) || 0); }

/* ---------- Kuitansi (dipakai loket, jurnal, riwayat) ---------- */
var Kuitansi = {
  html: function (x, s) {
    var baris = x.items.map(function (i, n) { return '<tr><td class="tengah">' + (n + 1) + '</td><td>' + esc(i.label || i.nama) + '</td><td class="kanan">' + Fmt.rp(i.nominal) + '</td></tr>'; }).join('');
    return '<div class="kuitansi">' + Cetak.kop(s) +
      '<h1>KUITANSI PEMBAYARAN</h1><h2>No. ' + esc(x.no_kuitansi) + (x.batal ? ' · <b style="color:#b91c1c">DIBATALKAN</b>' : '') + '</h2>' +
      '<table class="tanpa-garis"><tr><td style="width:150px">Telah terima dari</td><td>: <b>' + esc(x.nama) + '</b>' + (x.rombel ? ' (' + esc(x.rombel) + ')' : '') + '</td></tr>' +
      '<tr><td>Tanggal</td><td>: ' + esc(Fmt.tgl(x.tanggal)) + '</td></tr><tr><td>Metode</td><td>: ' + esc(x.metode) + '</td></tr></table>' +
      '<table><thead><tr><th style="width:36px">No</th><th>Pembayaran</th><th style="width:140px">Jumlah</th></tr></thead><tbody>' + baris +
      '<tr><th colspan="2" class="kanan">TOTAL</th><th class="kanan">' + Fmt.rp(x.total) + '</th></tr>' +
      (x.metode === 'Tunai' ? '<tr><td colspan="2" class="kanan">Diterima</td><td class="kanan">' + Fmt.rp(x.diterima) + '</td></tr><tr><td colspan="2" class="kanan">Kembalian</td><td class="kanan">' + Fmt.rp(x.kembalian) + '</td></tr>' : '') +
      '</tbody></table><p><i>Terbilang: ' + esc(terbilang(x.total)) + '</i></p>' + (x.catatan ? '<p>Catatan: ' + esc(x.catatan) + '</p>' : '') +
      (s.catatan_kuitansi ? '<p style="font-size:9pt">' + esc(s.catatan_kuitansi) + '</p>' : '') +
      '<div class="ttd"><div class="ttd-blok"><div>Penyetor,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(x.nama) + '</div></div>' +
      (x.qr && window.KuitansiPDF && window.qrcode ? '<div class="kw-qr">' + KuitansiPDF.svgQR(KuitansiPDF.urlCek(x), 92) + '<small>Pindai untuk cek keaslian</small></div>' : '') +
      '<div class="ttd-blok"><div>' + esc(s.kota || '') + ', ' + esc(Fmt.tgl(x.tanggal)) + '</div><div>Bendahara,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.bendahara_nama || x.kasir_nama || '') + '</div>' + (s.bendahara_nip ? '<div>NIP. ' + esc(s.bendahara_nip) + '</div>' : '') + '</div></div></div>';
  },
  cetak: function (x) {
    return Q('config.get', {}).then(function (c) { Cetak.buka('Kuitansi ' + x.no_kuitansi, Kuitansi.html(x, c.sekolah)); }, UI.galat);
  },
  tampil: function (x) {
    return Q('config.get', {}).then(function (c) {
      return UI.modal({ judul: 'Kuitansi ' + x.no_kuitansi, lebar: 'lebar', isi: '<div class="pratinjau-kuitansi">' + Kuitansi.html(x, c.sekolah) + '</div>' +
        (x.wa ? '<div class="catatan-peran">' + ikon('bell') + '<span>Notifikasi WhatsApp ke orang tua masuk antrean dan dikirim otomatis.</span></div>' : ''),
        tombol: [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }, { teks: ikon('print') + 'Cetak kuitansi', kelas: 'utama', aksi: function () { Cetak.buka('Kuitansi ' + x.no_kuitansi, Kuitansi.html(x, c.sekolah)); return false; } }] });
    }, UI.galat);
  }
};
function formBatalTrx(x, halId) {
  return UI.modal({ judul: 'Batalkan ' + x.no_kuitansi, isi: '<p class="teks">Transaksi <b>' + esc(x.nama) + '</b> sebesar <b>' + Fmt.rp(x.total) + '</b> akan dibatalkan. Tagihan yang dibayar kembali menjadi belum lunas. Riwayat tetap tersimpan.</p>' +
    Form.html([{ k: 'alasan', label: 'Alasan pembatalan', wajib: true, placeholder: 'Mis. salah input bulan' }]),
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Batalkan transaksi', kelas: 'bahaya', aksi: function (el) {
      return simpanLalu('spp.batal', { id: x.id, alasan: Form.baca(el).alasan }, halId).then(function () { UI.toast('Transaksi dibatalkan.'); Router.muatUlang(); return true; });
    } }] });
}

/* ========================================================================
   LOKET SPP
   ======================================================================== */
Router.daftar('loket', {
  judul: 'Loket SPP', kerangka: 'tabel',
  muat: function (st) {
    var m = [['siswa.list', { rombel_id: '', status: 'aktif' }], ['config.get', {}], ['struk.get', {}]];      // config + model struk siap tanpa menunggu
    if (st.siswa_id) m.push(['spp.siswa', { siswa_id: st.siswa_id, ta: st.ta || Sesi.boot.ta.aktif }]);
    return m;
  },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st);
    st.keranjang = st.keranjang || {};
    return Promise.all(m.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var semua = h[0], sekolah = h[1].sekolah, d = h[3], rb = petaRombel(), ta = st.ta || Sesi.boot.ta.aktif;
      if (d && d.siswa.id !== st.siswa_id) d = null;
      var bulanan = d ? d.tarif.filter(function (t) { return t.bulanan; }) : [], sekali = d ? d.tarif.filter(function (t) { return !t.bulanan; }) : [];
      if (d && (!st.tarifM || !bulanan.some(function (t) { return t.id === st.tarifM; }))) st.tarifM = bulanan.length ? bulanan[0].id : '';
      var tM = bulanan.filter(function (t) { return t.id === st.tarifM; })[0];

      /* ---- kepala loket ---- */
      var kepala = '<div class="kartu kasir-kepala"><div class="kk-judul"><span class="kk-ikon">' + ikon('card') + '</span><div><h2>Loket Penerimaan Pembayaran (Kasir Cepat)</h2><small>Bendahara: ' + esc(sekolah.bendahara_nama || Sesi.boot.me.nama) + ' · TA ' + esc(ta) + '</small></div></div>' +
        '<div class="kk-aksi"><span class="kk-jam" id="kk-jam">' + ikon('clock') + '<span></span></span>' +
        '<select id="f-ta" class="pilih-kecil" title="Tahun ajaran">' + opsiTA(ta) + '</select>' +
        (adminKah() ? '<button class="btn sekunder" data-atur-struk title="Atur model struk & printer">' + ikon('print') + 'Atur struk</button>' : '') +
        '<button class="btn kasir-utama" data-baru>' + ikon('plus') + 'Input Pembayaran Baru</button></div></div>';

      /* ---- kolom kiri ---- */
      var kiri = '<div class="kartu kasir-cari"><label class="label-kasir" for="cari-siswa">Cari / pilih siswa</label><div class="kotak-cari">' + ikon('search') +
        '<input id="cari-siswa" placeholder="Ketik nama, NIS, atau NISN siswa…" autocomplete="off" value="' + esc(st.cari || (d ? d.siswa.nama : '')) + '">' +
        '<button class="btn-ikon kecil" data-hapus-cari aria-label="Kosongkan"' + (st.cari || d ? '' : ' hidden') + '>' + ikon('x') + '</button></div><div id="hasil-cari" class="hasil-cari"></div></div>';
      if (!d) kiri += '<div class="kartu">' + UI.kosong('Pilih siswa', 'Cari siswa di atas untuk melihat matriks pelunasan dan menerima pembayaran.', 'cash') + '</div>';
      else {
        var s = d.siswa;
        kiri += '<div class="kasir-siswa"><div class="ks-atas"><span class="ks-chip">Siswa terpilih</span><button class="btn ks-ganti" data-ganti>Ganti Siswa</button></div>' +
          '<h2>' + esc(s.nama) + '</h2><div class="ks-info">NIS: ' + esc(s.nis || '-') + ' <i>|</i> NISN: ' + esc(s.nisn || '-') + ' <i>|</i> Kelas: <b>' + esc(s.rombel) + '</b></div>' +
          '<small class="ks-wa">' + (s.hp_ortu ? ikon('bell') + ' WA orang tua ' + esc(s.hp_ortu) : ikon('info') + ' Nomor WA orang tua belum diisi') + '</small>' +
          ((d.dispensasi || []).length ? '<div class="ks-disp">' + d.dispensasi.map(function (x) { return '<span>' + ikon('award') + '<b>' + esc(x.kriteria) + '</b> · ' + esc(x.label) + ' · ' + esc(x.tarif.join(', ')) + (x.sampai ? ' · s.d. ' + esc(Fmt.tglPendek(x.sampai)) : '') + '</span>'; }).join('') + '</div>' : '') +
          ikon('school', 'ks-hias') + '</div>';
        kiri += '<div class="kartu kasir-matriks">';
        if (!d.tarif.length) kiri += UI.kosong('Belum ada tarif untuk TA ' + d.ta, 'Atur di menu Tarif Biaya.', 'tag');
        else if (!tM) kiri += '<div class="km-kepala"><div><h3>Matriks Pelunasan</h3><small>Tidak ada tarif bulanan. Pilih tagihan sekali bayar lewat "Tambah Dana Lain" di form kasir.</small></div></div>';
        else {
          var adaBebas = tM.bulan.some(function (b) { return b.potongan > 0; });
          kiri += '<div class="km-kepala"><div><h3>Matriks Pelunasan ' + esc(tM.nama) + ' Bulanan</h3><small>Klik bulan bertanda merah/kuning untuk memilih tagihan · ' + Fmt.rp(tM.nominal) + ' / bulan</small></div>' +
            '<div class="km-legenda"><span><i class="l-lunas"></i>Lunas</span><span><i class="l-belum"></i>Belum</span><span><i class="l-kurang"></i>Kurang</span>' + (adaBebas ? '<span><i class="l-bebas"></i>Dispensasi</span>' : '') + '</div></div>' +
            (bulanan.length > 1 ? '<div class="tab-pil km-tab">' + bulanan.map(function (t) { return '<button data-tarif-m="' + t.id + '" class="' + (t.id === tM.id ? 'aktif' : '') + '">' + esc(t.nama) + '</button>'; }).join('') + '</div>' : '') +
            '<div class="matriks-bulan">' + tM.bulan.map(function (b) {
              var k = tM.id + '|' + b.bulan, pilih = !!st.keranjang[k], bebas = b.bebas && !b.dibayar, kelas = bebas ? 'lunas bebas' : b.sisa === 0 ? 'lunas' : b.dibayar > 0 ? 'kurang' : 'belum';
              var label = pilih ? 'Dipilih' : bebas ? 'Lunas (Bebas)' : b.sisa === 0 ? 'Lunas' : b.dibayar > 0 ? 'Kurang bayar' : 'Belum bayar';
              var tag = b.tagihan === undefined ? tM.nominal : b.tagihan;
              return '<button class="tile-bulan ' + kelas + (pilih ? ' dipilih' : '') + (b.potongan > 0 && !bebas ? ' potong' : '') + '" data-tagih="' + k + '"' + (b.sisa === 0 ? ' disabled' : '') + ' title="' + esc(namaBulanTA(d.ta, b.bulan) + (b.dispensasi ? ' · ' + b.dispensasi + ' (potongan ' + Fmt.rp(b.potongan) + ')' : '')) + '">' +
                '<span class="tb-nama">' + BULAN[b.bulan - 1] + (pilih ? ikon('check') : '') + '</span><span class="tb-status">' + label + '</span>' +
                '<span class="tb-nom">' + (bebas ? esc(b.dispensasi) : b.dibayar > 0 && b.sisa > 0 ? 'Sisa: ' + Fmt.rp(b.sisa) : (b.potongan > 0 ? '<s>' + Fmt.rp(tM.nominal) + '</s> ' : '') + Fmt.rp(tag)) + '</span></button>';
            }).join('') + '</div>';
        }
        kiri += '</div>';
        if (sekali.length) kiri += '<div class="kartu"><div class="kartu-kepala"><h3>Tagihan sekali bayar</h3></div><div class="daftar-sekali">' + sekali.map(function (t) {
          return '<div class="baris-sekali"><span><b>' + esc(t.nama) + '</b><small class="blok redup">' + (t.potongan > 0 ? '<s>' + Fmt.rp(t.nominal) + '</s> ' + Fmt.rp(t.tagihan) + ' · ' + esc(t.dispensasi) : Fmt.rp(t.nominal)) + (t.jatuh_tempo ? ' · jatuh tempo ' + esc(Fmt.tglPendek(t.jatuh_tempo)) : '') + '</small></span>' +
            (t.bebas && !t.dibayar ? UI.lencana('Lunas (Bebas)', 'teal') : t.sisa === 0 ? UI.lencana('Lunas', 'hijau') : t.dibayar ? UI.lencana('Sisa ' + Fmt.rp(t.sisa), 'kuning') : UI.lencana('Belum bayar', 'merah')) + '</div>';
        }).join('') + '</div></div>';
        kiri += '<div class="kartu"><div class="kartu-kepala"><h3>Riwayat pembayaran</h3></div>' + (d.riwayat.length ? tabel([{ judul: 'Tanggal' }, { judul: 'No. kuitansi' }, { judul: 'Rincian' }, { judul: 'Total', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          d.riwayat.map(function (x) { return '<tr class="' + (x.batal ? 'batal' : '') + '"><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td class="nowrap">' + esc(x.no_kuitansi) + (x.batal ? ' ' + UI.lencana('Batal', 'merah') : '') + '</td><td><small>' + esc(x.items.map(function (i) { return i.label; }).join(', ')) + '</small></td><td class="angka">' + Fmt.rp(x.total) + '</td><td class="aksi"><button class="btn-ikon" data-kw="' + x.id + '" title="Kuitansi">' + ikon('print') + '</button>' + (x.batal ? '' : '<button class="btn-ikon bahaya" data-batal="' + x.id + '" title="Batalkan">' + ikon('x') + '</button>') + '</td></tr>'; })) : '<p class="redup">Belum ada pembayaran.</p>') + '</div>';
      }
      ctx.el.innerHTML = '<div class="kasir">' + kepala + '<div class="kasir-grid"><div class="kasir-kiri">' + kiri + '</div><div class="kasir-kanan lekat-atas"><div class="kartu form-kasir" id="keranjang"></div></div></div></div>';

      /* ---- jam ---- */
      var jamEl = $('#kk-jam span', ctx.el), HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      var detak = function () { if (!document.body.contains(jamEl)) return clearInterval(tJam); var n = new Date(); jamEl.textContent = HARI[n.getDay()] + ', ' + ('0' + n.getDate()).slice(-2) + ' ' + BULAN[n.getMonth()].slice(0, 3) + ' ' + n.getFullYear() + ' ' + ('0' + n.getHours()).slice(-2) + '.' + ('0' + n.getMinutes()).slice(-2); };
      var tJam = setInterval(detak, 15000); detak();

      /* ---- pencarian instan (data siswa sudah di memori) ---- */
      var kotak = $('#hasil-cari', ctx.el), cariEl = $('#cari-siswa', ctx.el);
      var tampilCari = function () {
        var q = cariEl.value.trim().toLowerCase(); st.cari = cariEl.value; $('[data-hapus-cari]', ctx.el).hidden = !cariEl.value;
        if (q.length < 2 || (d && cariEl.value === d.siswa.nama)) { kotak.innerHTML = ''; return; }
        var hasil = semua.filter(function (s) { return (s.nama + ' ' + s.nis + ' ' + s.nisn).toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
        kotak.innerHTML = hasil.length ? hasil.map(function (s) { return '<button class="item-cari" data-pilih="' + s.id + '"><b>' + esc(s.nama) + '</b><small>' + esc((rb[s.rombel_id] || {}).nama || '-') + ' · NIS ' + esc(s.nis || '-') + '</small></button>'; }).join('') : '<p class="redup kecil">Tidak ditemukan.</p>';
      };
      cariEl.addEventListener('input', tampilCari);
      cariEl.addEventListener('focus', function () { if (d && cariEl.value === d.siswa.nama) cariEl.select(); });
      cariEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = $('[data-pilih]', kotak); if (b) b.click(); } });
      var siapPilih = function (b) { Data.prefetch([['spp.siswa', { siswa_id: b.dataset.pilih, ta: ta }]], true); };
      kotak.addEventListener('mouseover', function (e) { var b = e.target.closest('[data-pilih]'); if (b) siapPilih(b); });
      if (st.cari && !d) tampilCari();
      if (!d) setTimeout(function () { cariEl.focus(); }, 0);

      /* ---- form kasir ---- */
      var daftarItem = function () { return Object.keys(st.keranjang).map(function (k) { return st.keranjang[k]; }); };
      var totalItem = function () { return daftarItem().reduce(function (a, i) { return a + angkaDari(i.nominal); }, 0); };
      var singkatRp = function (n) { return n >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + 'jt' : Math.round(n / 1000) + 'rb'; };
      var saran = function (t) {           // nominal uang yang lazim diterima, selalu di atas total
        var o = []; [50000, 100000, 250000, 500000, 1000000].forEach(function (p) { var c = Math.floor(t / p) * p + p; if (o.indexOf(c) < 0) o.push(c); });
        return o.sort(function (a, b) { return a - b; }).slice(0, 3);
      };
      var renderKeranjang = function () {
        var el = $('#keranjang', ctx.el), items = daftarItem();
        var kepalaF = '<div class="fk-kepala"><h3>' + ikon('file') + 'Form Pembayaran Kasir</h3><span class="fk-no">KW-' + new Date().getFullYear() + '-otomatis</span></div>';
        if (!d) { el.innerHTML = kepalaF + '<p class="redup">Belum ada siswa dipilih. Cari siswa di sebelah kiri.</p>'; return; }
        var lain = [];
        sekali.forEach(function (t) { if (t.sisa > 0 && !st.keranjang[t.id + '|']) lain.push([t.id + '|', t.nama + ' · ' + Fmt.rp(t.sisa)]); });
        bulanan.forEach(function (t) { if (t.id === st.tarifM) return; t.bulan.forEach(function (b) { var k = t.id + '|' + b.bulan; if (b.sisa > 0 && !st.keranjang[k]) lain.push([k, t.nama + ' ' + namaBulanTA(d.ta, b.bulan) + ' · ' + Fmt.rp(b.sisa)]); }); });
        var total = totalItem(), metode = st.metode || 'Tunai', tunai = metode === 'Tunai';
        el.innerHTML = kepalaF + '<div class="label-kasir">Rincian items tagihan</div>' +
          '<div class="fk-lain"><label>+ Tambah Dana Lain (Opsional)</label><select id="dana-lain"' + (lain.length ? '' : ' disabled') + '><option value="">' + (lain.length ? '-- Pilih Jenis Tagihan Lain --' : 'Tidak ada tagihan lain') + '</option>' + lain.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>'; }).join('') + '</select></div>' +
          (items.length ? '<div class="fk-item">' + items.map(function (i) {
            return '<div class="fk-baris">' + ikon('tag') + '<div class="fk-lbl"><b>' + esc(i.label) + '</b>' + (angkaDari(i.nominal) < i.sisa ? '<small>Dicicil · sisa tagihan ' + Fmt.rp(i.sisa) + '</small>' : '') + '</div>' +
              '<input class="fk-nom" inputmode="numeric" data-nom="' + i.k + '" value="' + Fmt.angka(i.nominal) + '" title="Ubah untuk mencicil"><button class="btn-ikon fk-buang" data-buang="' + i.k + '" aria-label="Buang">' + ikon('x') + '</button></div>';
          }).join('') + '</div>' : '<p class="fk-kosong">Klik bulan di matriks atau pilih "Tambah Dana Lain".</p>') +
          '<div class="fk-total"><div><span>Total Tagihan:</span><b id="total-krj">' + Fmt.rp(total) + '</b></div><div><span>Metode Bayar:</span><select id="metode">' + METODE.map(function (x) { return '<option value="' + x + '"' + (x === metode ? ' selected' : '') + '>' + (x === 'Tunai' ? 'Tunai / Cash' : x) + '</option>'; }).join('') + '</select></div></div>' +
          '<div id="blok-tunai"' + (tunai ? '' : ' hidden') + '><label class="label-kasir" for="diterima">Uang diterima (Rp)</label><input id="diterima" class="fk-terima" inputmode="numeric" value="' + (st.diterima ? Fmt.angka(st.diterima) : '') + '" placeholder="' + Fmt.angka(total) + '">' +
          '<div class="fk-cepat" id="fk-cepat"></div></div>' +
          '<div class="fk-kembali" id="kembalian"></div>' +
          '<label class="label-kasir" for="catatan">Catatan pembayaran (opsional)</label><input id="catatan" class="fk-catatan" placeholder="Misal: Titip wali murid, dll." value="' + esc(st.catatan || '') + '">' +
          '<button class="btn kasir-utama penuh besar" data-bayar' + (items.length ? '' : ' disabled') + '>' + ikon('print') + 'Proses Pembayaran & Cetak Kuitansi</button>';
        hitungKembali();
      };
      var hitungKembali = function () {
        var items = daftarItem(), total = totalItem();
        var t = $('#total-krj', ctx.el); if (t) t.textContent = Fmt.rp(total);
        var cp = $('#fk-cepat', ctx.el); if (cp) cp.innerHTML = '<button data-cepat="' + total + '">Uang Pas</button>' + saran(total).map(function (n) { return '<button data-cepat="' + n + '">' + singkatRp(n) + '</button>'; }).join('');
        var k = $('#kembalian', ctx.el); if (!k) return;
        var tunai = (st.metode || 'Tunai') === 'Tunai', dit = angkaDari(st.diterima) || total;
        k.className = 'fk-kembali' + (tunai && items.length && dit < total ? ' kurang' : '');
        k.hidden = !tunai || !items.length;
        k.innerHTML = dit >= total ? '<span>Kembalian:</span><b>' + Fmt.rp(dit - total) + '</b>' : '<span>Uang kurang:</span><b>' + Fmt.rp(total - dit) + '</b>';
      };
      renderKeranjang();

      var cariTagih = function (k) {
        var p = k.split('|'), t = d.tarif.filter(function (x) { return x.id === p[0]; })[0]; if (!t) return null;
        if (t.bulanan) { var b = t.bulan.filter(function (x) { return String(x.bulan) === p[1]; })[0]; return { k: k, tarif_id: t.id, bulan: b.bulan, label: t.nama + ' Bulanan — ' + namaBulanTA(d.ta, b.bulan), sisa: b.sisa, nominal: b.sisa }; }
        return { k: k, tarif_id: t.id, bulan: '', label: t.nama, sisa: t.sisa, nominal: t.sisa };
      };
      var tandaiTile = function (k) {
        var c = $('[data-tagih="' + k + '"]', ctx.el); if (!c) return;
        var pilih = !!st.keranjang[k]; c.classList.toggle('dipilih', pilih);
        var nm = $('.tb-nama', c), lb = $('.tb-status', c);
        nm.innerHTML = esc(nm.textContent) + (pilih ? ikon('check') : '');
        lb.textContent = pilih ? 'Dipilih' : c.classList.contains('kurang') ? 'Kurang bayar' : 'Belum bayar';
      };
      var reset = function () { st.siswa_id = ''; st.keranjang = {}; st.diterima = ''; st.catatan = ''; st.cari = ''; st.tarifM = ''; Router.muatUlang(); };
      ctx.on('click', '[data-pilih]', function (e, b) { st.siswa_id = b.dataset.pilih; st.keranjang = {}; st.diterima = ''; st.catatan = ''; st.cari = ''; st.tarifM = ''; Router.muatUlang(); });
      ctx.on('click', '[data-baru]', reset);
      ctx.on('click', '[data-ganti]', function () { cariEl.value = ''; st.cari = ''; kotak.innerHTML = ''; cariEl.focus(); $('[data-hapus-cari]', ctx.el).hidden = true; });
      ctx.on('click', '[data-hapus-cari]', function () { cariEl.value = ''; st.cari = ''; kotak.innerHTML = ''; cariEl.focus(); $('[data-hapus-cari]', ctx.el).hidden = true; });
      ctx.on('change', '#f-ta', function (e, s) { st.ta = s.value; st.keranjang = {}; Router.muatUlang(); });
      ctx.on('click', '[data-tarif-m]', function (e, b) { st.tarifM = b.dataset.tarifM; Router.muatUlang(); });
      ctx.on('click', '[data-tagih]', function (e, b) {
        var k = b.dataset.tagih;
        if (st.keranjang[k]) delete st.keranjang[k]; else { var it = cariTagih(k); if (it) st.keranjang[k] = it; }
        tandaiTile(k); renderKeranjang();
      });
      ctx.on('change', '#dana-lain', function (e, s) { if (!s.value) return; var it = cariTagih(s.value); if (it) st.keranjang[s.value] = it; tandaiTile(s.value); renderKeranjang(); });
      ctx.on('click', '[data-buang]', function (e, b) { delete st.keranjang[b.dataset.buang]; tandaiTile(b.dataset.buang); renderKeranjang(); });
      ctx.on('input', '[data-nom]', function (e, i) { var it = st.keranjang[i.dataset.nom]; it.nominal = angkaDari(i.value); hitungKembali(); });
      ctx.on('change', '[data-nom]', function (e, i) { var it = st.keranjang[i.dataset.nom]; if (it.nominal > it.sisa) it.nominal = it.sisa; if (it.nominal < 1) it.nominal = it.sisa; renderKeranjang(); });
      ctx.on('change', '#metode', function (e, s) { st.metode = s.value; $('#blok-tunai', ctx.el).hidden = s.value !== 'Tunai'; hitungKembali(); });
      ctx.on('input', '#diterima', function (e, i) { st.diterima = angkaDari(i.value); hitungKembali(); });
      ctx.on('click', '[data-cepat]', function (e, b) { st.diterima = +b.dataset.cepat; var i = $('#diterima', ctx.el); i.value = Fmt.angka(st.diterima); hitungKembali(); });
      ctx.on('input', '#catatan', function (e, i) { st.catatan = i.value; });
      ctx.on('click', '[data-bayar]', function (e, b) {
        var items = daftarItem().map(function (i) { return { tarif_id: i.tarif_id, bulan: i.bulan, nominal: angkaDari(i.nominal) }; });
        var total = items.reduce(function (a, i) { return a + i.nominal; }, 0), metode = st.metode || 'Tunai', dit = metode === 'Tunai' ? (angkaDari(st.diterima) || total) : total;
        if (dit < total) return UI.toast('Uang diterima kurang ' + Fmt.rp(total - dit) + '.', 'galat');
        b.disabled = true; b.classList.add('memuat');
        simpanLalu('spp.bayar', { siswa_id: d.siswa.id, ta: d.ta, items: items, metode: metode, diterima: dit, catatan: st.catatan || '' }, 'loket', [['dash.data', {}]])
          .then(function (x) { st.keranjang = {}; st.diterima = ''; st.catatan = ''; UI.toast('Pembayaran ' + x.no_kuitansi + ' tersimpan.'); Router.muatUlang(); StrukUI.tampil(x); },
            function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      });
      var cariTrx = function (id) { return d.riwayat.filter(function (x) { return x.id === id; })[0]; };
      ctx.on('click', '[data-kw]', function (e, b) { StrukUI.tampil(cariTrx(b.dataset.kw)); });
      ctx.on('click', '[data-batal]', function (e, b) { formBatalTrx(cariTrx(b.dataset.batal), 'loket'); });
      ctx.on('click', '[data-atur-struk]', function () { StrukUI.editor(); });
    });
  }
});

/* ========================================================================
   JURNAL KAS
   ======================================================================== */
function awalBulan() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-01'; }
function hariIniISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
Router.daftar('jurnal', {
  judul: 'Jurnal Kas', kerangka: 'tabel',
  muat: function (st) { return [['trx.list', { dari: st.dari || awalBulan(), sampai: st.sampai || hariIniISO() }]]; },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st)[0];
    return Q(m[0], m[1]).then(function (d) {
      if (ctx.basi()) return;
      var q = (st.q || '').toLowerCase(), jenis = st.jenis || 'semua';
      /* gabung penerimaan & pengeluaran menjadi satu buku kas */
      var semua = d.baris.map(function (x) { return { j: 'masuk', id: x.id, tanggal: x.tanggal, no: x.no_kuitansi, judul: x.nama + (x.rombel ? ' (' + x.rombel + ')' : ''), ket: x.items.map(function (i) { return i.label; }).join(', '), metode: x.metode, masuk: x.total, keluar: 0, batal: x.batal, ref: x }; })
        .concat((d.keluar || []).map(function (x) { return { j: 'keluar', id: x.id, tanggal: x.tanggal, no: x.no_bukti, judul: x.kategori, ket: x.uraian + (x.penerima ? ' · ' + x.penerima : ''), metode: x.metode, masuk: 0, keluar: x.jumlah, batal: x.batal, ref: x }; }))
        .sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal) || b.no.localeCompare(a.no); });
      var baris = semua.filter(function (x) { return (jenis === 'semua' || x.j === jenis) && (!q || (x.judul + ' ' + x.no + ' ' + x.ket).toLowerCase().indexOf(q) >= 0); });
      var kpi = function (warna, ik, label, nilai, sub) { return '<div class="kartu kpi ' + warna + '"><div class="kpi-ikon">' + ikon(ik) + '</div><div><small>' + label + '</small><b>' + nilai + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div></div>'; };
      ctx.el.innerHTML = '<div class="bilah-alat"><div class="kiri"><label class="fld-inline">Dari <input type="date" id="f-dari" value="' + esc(d.dari) + '"></label><label class="fld-inline">s.d. <input type="date" id="f-sampai" value="' + esc(d.sampai) + '"></label>' +
        '<div class="tab-pil"><button data-cepat="hari">Hari ini</button><button data-cepat="bulan">Bulan ini</button><button data-cepat="ta">TA aktif</button></div>' +
        '<div class="tab-pil">' + [['semua', 'Semua'], ['masuk', 'Masuk'], ['keluar', 'Keluar']].map(function (x) { return '<button data-jenis="' + x[0] + '" class="' + (x[0] === jenis ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<label class="cari">' + ikon('search') + '<input id="q" placeholder="Cari nama / nomor / uraian" value="' + esc(st.q || '') + '"></label></div>' +
        '<div class="kanan"><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak buku kas</button></div></div>' +
        '<div class="grid-kpi">' + kpi('hijau', 'cash', 'Penerimaan', Fmt.rp(d.total), d.jumlah + ' transaksi' + (d.batal ? ' · ' + d.batal + ' batal' : '')) +
        kpi('merah', 'file', 'Pengeluaran', Fmt.rp(d.totalKeluar || 0), (d.keluar || []).filter(function (x) { return !x.batal; }).length + ' bukti') +
        kpi('biru', 'ledger', 'Selisih periode', Fmt.rp(d.total - (d.totalKeluar || 0)), 'masuk − keluar') +
        kpi('ungu', 'database', 'Saldo akhir', Fmt.rp(d.saldoAkhir || 0), 'saldo awal ' + Fmt.rp(d.saldoAwal || 0)) + '</div>' +
        '<div class="grid-dua"><div class="kartu">' + tabel([{ judul: 'Tanggal' }, { judul: 'Nomor' }, { judul: 'Uraian' }, { judul: 'Masuk', kelas: 'angka' }, { judul: 'Keluar', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          baris.map(function (x) {
            return '<tr class="' + (x.batal ? 'batal' : '') + '"><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td class="nowrap">' + esc(x.no) + (x.batal ? ' ' + UI.lencana('Batal', 'merah') : '') + '</td>' +
              '<td><b>' + esc(x.judul) + '</b><small class="blok">' + esc(x.ket) + ' · ' + esc(x.metode) + '</small></td><td class="angka teks-hijau">' + (x.masuk ? Fmt.rp(x.masuk) : '') + '</td><td class="angka teks-merah">' + (x.keluar ? Fmt.rp(x.keluar) : '') + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-kw="' + x.j + '|' + x.id + '" title="' + (x.j === 'masuk' ? 'Kuitansi' : 'Bukti pengeluaran') + '">' + ikon('print') + '</button>' + (x.batal ? '' : '<button class="btn-ikon bahaya" data-batal="' + x.j + '|' + x.id + '" title="Batalkan">' + ikon('x') + '</button>') + '</td></tr>';
          }), 'Tidak ada transaksi pada rentang ini') + '</div>' +
        '<div class="kolom-samping"><div class="kartu"><div class="kartu-kepala"><h3>Penerimaan per jenis biaya</h3></div>' + (Object.keys(d.perTarif).length ? '<table class="tabel"><tbody>' + Object.keys(d.perTarif).sort().map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="angka">' + Fmt.rp(d.perTarif[k]) + '</td></tr>'; }).join('') + '<tr><th>Total</th><th class="angka">' + Fmt.rp(d.total) + '</th></tr></tbody></table>' : '<p class="redup">Belum ada.</p>') + '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Penerimaan per metode</h3></div><table class="tabel"><tbody>' + METODE.map(function (mt) { return '<tr><td>' + mt + '</td><td class="angka">' + Fmt.rp(d.perMetode[mt] || 0) + '</td></tr>'; }).join('') + '</tbody></table></div></div></div>';
      var ganti = function () { st.dari = $('#f-dari', ctx.el).value; st.sampai = $('#f-sampai', ctx.el).value; Router.muatUlang(); };
      ctx.on('change', '#f-dari', ganti); ctx.on('change', '#f-sampai', ganti);
      ctx.on('click', '[data-cepat]', function (e, b) { rentangCepat(st, b.dataset.cepat); Router.muatUlang(); });
      ctx.on('click', '[data-jenis]', function (e, b) { st.jenis = b.dataset.jenis; Router.muatUlang(); });
      ctx.on('input', '#q', debounce(function () { st.q = $('#q', ctx.el).value; Router.muatUlang(); }, 250));
      var cari = function (v) { var p = v.split('|'); return semua.filter(function (x) { return x.j === p[0] && x.id === p[1]; })[0]; };
      ctx.on('click', '[data-kw]', function (e, b) { var x = cari(b.dataset.kw); if (x.j === 'masuk') StrukUI.tampil(x.ref); else BuktiKeluar.tampil(x.ref); });
      ctx.on('click', '[data-batal]', function (e, b) { var x = cari(b.dataset.batal); if (x.j === 'masuk') formBatalTrx(x.ref, 'jurnal'); else formBatalKeluar(x.ref, 'jurnal'); });
      var urutNaik = function () { return semua.filter(function (x) { return !x.batal; }).slice().reverse(); };
      ctx.on('click', '[data-excel]', function () {
        var saldo = d.saldoAwal || 0;
        Lib.unduhExcel('Buku Kas ' + d.dari + ' sd ' + d.sampai + '.xlsx', [{ nama: 'Buku Kas', lebar: [12, 20, 10, 30, 50, 10, 14, 14, 14], baris: [{ Tanggal: d.dari, Nomor: '', Jenis: '', Uraian: 'Saldo awal', Rincian: '', Metode: '', Masuk: '', Keluar: '', Saldo: saldo }].concat(urutNaik().map(function (x) {
          saldo += x.masuk - x.keluar;
          return { Tanggal: x.tanggal, Nomor: x.no, Jenis: x.j === 'masuk' ? 'Masuk' : 'Keluar', Uraian: x.judul, Rincian: x.ket, Metode: x.metode, Masuk: x.masuk || '', Keluar: x.keluar || '', Saldo: saldo };
        })) }, { nama: 'Penerimaan per Jenis', baris: Object.keys(d.perTarif).map(function (k) { return { Jenis: k, Jumlah: d.perTarif[k] }; }) }]).catch(UI.galat);
      });
      ctx.on('click', '[data-cetak]', function () {
        Q('config.get', {}).then(function (c) {
          var s = c.sekolah, saldo = d.saldoAwal || 0;
          Cetak.buka('Buku Kas Umum', Cetak.kop(s) + '<h1>BUKU KAS UMUM</h1><h2>' + esc(Fmt.tgl(d.dari)) + ' s.d. ' + esc(Fmt.tgl(d.sampai)) + '</h2>' +
            '<table><thead><tr><th>No</th><th>Tanggal</th><th>Nomor</th><th>Uraian</th><th>Penerimaan</th><th>Pengeluaran</th><th>Saldo</th></tr></thead><tbody>' +
            '<tr><td></td><td>' + esc(Fmt.tglPendek(d.dari)) + '</td><td></td><td><i>Saldo awal</i></td><td></td><td></td><td class="kanan">' + Fmt.rp(saldo) + '</td></tr>' +
            urutNaik().map(function (x, i) { saldo += x.masuk - x.keluar; return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td>' + esc(x.no) + '</td><td>' + esc(x.judul) + '<br><small>' + esc(x.ket) + '</small></td><td class="kanan">' + (x.masuk ? Fmt.rp(x.masuk) : '') + '</td><td class="kanan">' + (x.keluar ? Fmt.rp(x.keluar) : '') + '</td><td class="kanan">' + Fmt.rp(saldo) + '</td></tr>'; }).join('') +
            '<tr><th colspan="4" class="kanan">JUMLAH</th><th class="kanan">' + Fmt.rp(d.total) + '</th><th class="kanan">' + Fmt.rp(d.totalKeluar || 0) + '</th><th class="kanan">' + Fmt.rp(d.saldoAkhir || 0) + '</th></tr></tbody></table>' +
            Cetak.ttd(s, ttdBendahara(s)), { mendatar: true });
        }, UI.galat);
      });
    });
  }
});
function rentangCepat(st, c) {
  var ta = Sesi.boot.ta.aktif.split('/');
  if (c === 'hari') st.dari = st.sampai = hariIniISO(); else if (c === 'bulan') { st.dari = awalBulan(); st.sampai = hariIniISO(); } else { st.dari = ta[0] + '-07-01'; st.sampai = ta[1] + '-06-30'; }
}
function ttdBendahara(s) { return '<div class="ttd-blok"><div>&nbsp;</div><div>Bendahara,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.bendahara_nama || '..............................') + '</div><div>NIP. ' + esc(s.bendahara_nip || '-') + '</div></div>'; }

/* ========================================================================
   PENGELUARAN (kas keluar) + kategori + bukti pengeluaran
   ======================================================================== */
var BuktiKeluar = {
  html: function (x, s) {
    if (x.rincian && x.rincian.length) return BuktiKeluar.tandaTerima(x, s);
    return '<style>@page{size:A5 landscape;margin:9mm 11mm}</style><div class="kuitansi">' + Cetak.kop(s) +
      '<h1>BUKTI PENGELUARAN KAS</h1><h2>No. ' + esc(x.no_bukti) + (x.batal ? ' · <b style="color:#b91c1c">DIBATALKAN</b>' : '') + '</h2>' +
      '<table class="tanpa-garis"><tr><td style="width:170px">Tanggal</td><td>: ' + esc(Fmt.tgl(x.tanggal)) + '</td></tr>' +
      '<tr><td>Kategori</td><td>: ' + esc(x.kategori) + '</td></tr><tr><td>Dibayarkan kepada</td><td>: <b>' + esc(x.penerima || '-') + '</b></td></tr>' +
      '<tr><td>Untuk keperluan</td><td>: ' + esc(x.uraian) + '</td></tr><tr><td>Metode</td><td>: ' + esc(x.metode) + '</td></tr>' +
      '<tr><td>Jumlah</td><td>: <b style="font-size:13pt">' + Fmt.rp(x.jumlah) + '</b></td></tr><tr><td>Terbilang</td><td>: <i>' + esc(terbilang(x.jumlah)) + '</i></td></tr>' +
      (x.catatan ? '<tr><td>Catatan</td><td>: ' + esc(x.catatan) + '</td></tr>' : '') + '</table>' +
      '<div class="ttd" style="margin-top:14px"><div class="ttd-blok" style="min-width:150px"><div>&nbsp;</div><div>Penerima,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(x.penerima || '..............................') + '</div></div>' +
      '<div class="ttd-blok" style="min-width:150px"><div>Mengetahui,</div><div>' + esc(s.kepsek_jabatan || 'Kepala Sekolah') + '</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.kepsek_nama || '') + '</div><div>NIP. ' + esc(s.kepsek_nip || '-') + '</div></div>' +
      '<div class="ttd-blok" style="min-width:150px"><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(Fmt.tgl(x.tanggal)) + '</div><div>Bendahara,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.bendahara_nama || x.kasir_nama || '') + '</div>' + (s.bendahara_nip ? '<div>NIP. ' + esc(s.bendahara_nip) + '</div>' : '') + '</div></div></div>';
  },
  /* Daftar tanda terima (kategori yang melibatkan guru): satu baris per guru, kolom tanda tangan zig-zag */
  tandaTerima: function (x, s) {
    var baris = x.rincian.map(function (r, i) {
      var no = i + 1, kiri = no % 2 === 1;
      return '<tr><td class="tengah">' + no + '</td><td><b>' + esc(r.nama) + '</b>' + (r.nip ? '<br><small>NIP. ' + esc(r.nip) + '</small>' : '') + '</td><td class="kanan nowrap">' + Fmt.rp(r.jumlah) + '</td>' +
        '<td class="ttd-zz">' + (kiri ? '<span class="zz kiri">' + no + '. ..................</span>' : '<span class="zz kanan">' + no + '. ..................</span>') + '</td></tr>';
    }).join('');
    return '<style>@page{size:A4 portrait;margin:14mm 16mm}.tt td,.tt th{padding:5px 7px;vertical-align:middle}.tt .ttd-zz{width:34%;height:34px;position:relative}.tt .zz{position:absolute;bottom:6px;font-size:9pt;color:#333}.tt .zz.kiri{left:8px}.tt .zz.kanan{left:50%}.info-tt td{border:0;padding:2px 4px}</style>' +
      '<div class="kuitansi">' + Cetak.kop(s) + '<h1>DAFTAR TANDA TERIMA</h1><h2>' + esc(x.kategori) + ' · No. ' + esc(x.no_bukti) + (x.batal ? ' · <b style="color:#b91c1c">DIBATALKAN</b>' : '') + '</h2>' +
      '<table class="tanpa-garis info-tt"><tr><td style="width:150px">Untuk keperluan</td><td>: ' + esc(x.uraian) + '</td></tr><tr><td>Tanggal</td><td>: ' + esc(Fmt.tgl(x.tanggal)) + '</td></tr><tr><td>Metode</td><td>: ' + esc(x.metode) + '</td></tr>' + (x.catatan ? '<tr><td>Catatan</td><td>: ' + esc(x.catatan) + '</td></tr>' : '') + '</table>' +
      '<table class="tt"><thead><tr><th style="width:34px">No</th><th>Nama</th><th style="width:120px">Jumlah</th><th>Tanda tangan</th></tr></thead><tbody>' + baris +
      '<tr><th colspan="2" class="kanan">JUMLAH</th><th class="kanan nowrap">' + Fmt.rp(x.jumlah) + '</th><th></th></tr></tbody></table>' +
      '<p style="margin:6px 0 0"><i>Terbilang: ' + esc(terbilang(x.jumlah)) + '</i></p>' +
      '<div class="ttd" style="margin-top:16px"><div class="ttd-blok" style="min-width:170px"><div>Mengetahui,</div><div>' + esc(s.kepsek_jabatan || 'Kepala Sekolah') + '</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.kepsek_nama || '') + '</div><div>NIP. ' + esc(s.kepsek_nip || '-') + '</div></div>' +
      '<div class="ttd-blok" style="min-width:170px"><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(Fmt.tgl(x.tanggal)) + '</div><div>Bendahara,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.bendahara_nama || x.kasir_nama || '') + '</div>' + (s.bendahara_nip ? '<div>NIP. ' + esc(s.bendahara_nip) + '</div>' : '') + '</div></div></div>';
  },
  tampil: function (x) {
    return Q('config.get', {}).then(function (c) {
      return UI.modal({ judul: 'Bukti ' + x.no_bukti, lebar: 'lebar', isi: '<div class="pratinjau-kuitansi">' + BuktiKeluar.html(x, c.sekolah) + '</div>',
        tombol: [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }, { teks: ikon('print') + (x.rincian && x.rincian.length ? 'Cetak daftar tanda terima (A4)' : 'Cetak bukti (A5)'), kelas: 'utama', aksi: function () { Cetak.buka((x.rincian && x.rincian.length ? 'Tanda Terima ' : 'Bukti ') + x.no_bukti, BuktiKeluar.html(x, c.sekolah)); return false; } }] });
    }, UI.galat);
  }
};
function formBatalKeluar(x, halId) {
  return UI.modal({ judul: 'Batalkan ' + x.no_bukti, isi: '<p class="teks">Pengeluaran <b>' + esc(x.uraian) + '</b> sebesar <b>' + Fmt.rp(x.jumlah) + '</b> akan dibatalkan. Riwayat tetap tersimpan dan tercatat di audit.</p>' +
    Form.html([{ k: 'alasan', label: 'Alasan pembatalan', wajib: true, placeholder: 'Mis. salah input jumlah' }]),
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Batalkan pengeluaran', kelas: 'bahaya', aksi: function (el) {
      return simpanLalu('keluar.batal', { id: x.id, alasan: Form.baca(el).alasan }, halId).then(function () { UI.toast('Pengeluaran dibatalkan.'); Router.muatUlang(); return true; });
    } }] });
}
function formKeluar(kategori, guru) {
  var aktif = kategori.filter(function (k) { return k.aktif; }), rincian = [], pilihSaran = 0;
  guru = guru || [];
  if (!aktif.length) return UI.toast('Buat kategori pengeluaran dulu (tombol Kategori).', 'galat');
  var blok = '<div class="blok-guru" hidden><div class="bg-kepala"><div><b>' + ikon('users') + 'Guru / penerima</b><small>Pilih dari daftar, bisa lebih dari satu. Nama tidak ada? Ketik lalu tekan Enter.</small></div></div>' +
    '<div class="bg-cari">' + ikon('search') + '<input id="bg-q" placeholder="Ketik nama guru…" autocomplete="off"><div class="bg-saran" hidden></div></div>' +
    '<div class="bg-daftar"></div>' +
    '<div class="bg-bawah"><div class="bg-sama"><span>Jumlah sama untuk semua</span><input id="bg-sama" inputmode="numeric" placeholder="Rp"><button type="button" class="btn sekunder kecil" data-bg-sama>Terapkan</button></div>' +
    '<div class="bg-total"><span id="bg-n">0 orang</span><b id="bg-total">Rp 0</b></div></div></div>';
  return UI.modal({ judul: 'Catat pengeluaran', lebar: 'lebar', isi: Form.html([
    { k: 'tanggal', label: 'Tanggal', tipe: 'date', wajib: true, lebar: 'setengah' },
    { k: 'kategori_id', label: 'Kategori', tipe: 'select', wajib: true, opsi: aktif.map(function (k) { return [k.id, k.nama + (k.guru ? ' (pilih guru)' : '')]; }), kosong: '— pilih kategori —', lebar: 'setengah' },
    { k: 'uraian', label: 'Untuk keperluan / uraian', wajib: true, placeholder: 'Mis. Beli kertas HVS 5 rim untuk ujian', },
    { k: 'penerima', label: 'Dibayarkan kepada', placeholder: 'Nama orang / toko', lebar: 'setengah' },
    { k: 'jumlah', label: 'Jumlah (Rp)', wajib: true, tipe: 'number', lebar: 'setengah' },
    { k: 'metode', label: 'Metode', tipe: 'select', opsi: ['Tunai', 'Transfer'], lebar: 'setengah' },
    { k: 'catatan', label: 'Catatan (opsional)', lebar: 'setengah' }
  ], { tanggal: hariIniISO(), metode: 'Tunai' }) + blok,
  saatBuka: function (el) {
    var bg = $('.blok-guru', el), q = $('#bg-q', el), saran = $('.bg-saran', el), fldPen = $('[name=penerima]', el).closest('.fld'), fldJml = $('[name=jumlah]', el).closest('.fld');
    $('[name=uraian]', el).closest('.fld').after(bg);
    var modeGuru = function () { var k = aktif.filter(function (x) { return x.id === $('[name=kategori_id]', el).value; })[0]; return !!(k && k.guru); };
    var total = function () { return rincian.reduce(function (a, r) { return a + (Number(r.jumlah) || 0); }, 0); };
    var segarTotal = function () { $('#bg-total', el).textContent = Fmt.rp(total()); $('#bg-n', el).textContent = rincian.length + ' orang'; };
    var gambar = function () {
      $('.bg-daftar', el).innerHTML = rincian.length ? rincian.map(function (r, i) {
        return '<div class="bg-baris"><span class="bg-no">' + (i + 1) + '</span><div class="bg-nm"><b>' + esc(r.nama) + '</b><small>' + (r.nip ? 'NIP ' + esc(r.nip) : (r.manual ? 'Diketik manual' : '')) + '</small></div>' +
          '<label class="bg-jml"><span>Rp</span><input inputmode="numeric" data-bg-j="' + i + '" value="' + (r.jumlah ? r.jumlah : '') + '" placeholder="0"></label><button type="button" class="btn-ikon bahaya" data-bg-hapus="' + i + '" title="Hapus">' + ikon('x') + '</button></div>';
      }).join('') : '<p class="bg-kosong">Belum ada guru dipilih.</p>';
      segarTotal();
    };
    var terapMode = function () { var g = modeGuru(); bg.hidden = !g; fldPen.hidden = g; fldJml.hidden = g; $('[name=jumlah]', el).required = !g; if (g) gambar(); };
    var tambah = function (o) {
      if (!o || !o.nama) return;
      if (rincian.some(function (r) { return r.nama.toLowerCase() === o.nama.toLowerCase(); })) return UI.toast(o.nama + ' sudah ada di daftar.', 'galat');
      var sama = Number(String($('#bg-sama', el).value).replace(/[^\d]/g, '')) || 0;
      rincian.push({ nama: o.nama, nip: o.nip || '', jumlah: sama || '', manual: !!o.manual }); q.value = ''; saran.hidden = true; gambar();
      var inp = $('[data-bg-j="' + (rincian.length - 1) + '"]', el); if (inp && !sama) inp.focus(); else q.focus();
    };
    var cocok = function () {
      var t = q.value.trim().toLowerCase(), dipakai = {}; rincian.forEach(function (r) { dipakai[r.nama.toLowerCase()] = 1; });
      var h = guru.filter(function (g) { return !dipakai[g.nama.toLowerCase()] && (!t || g.nama.toLowerCase().indexOf(t) >= 0 || (g.nip && g.nip.indexOf(t) >= 0)); }).slice(0, 8);
      var persis = guru.some(function (g) { return g.nama.toLowerCase() === t; });
      if (t && !persis) h.push({ nama: q.value.trim(), manual: true });
      return h;
    };
    var tampilSaran = function () {
      var h = cocok(); pilihSaran = Math.min(pilihSaran, Math.max(0, h.length - 1));
      saran.innerHTML = h.length ? h.map(function (g, i) { return '<button type="button" class="' + (i === pilihSaran ? 'aktif' : '') + '" data-bg-pilih="' + i + '">' + (g.manual ? ikon('plus') + 'Tambah "<b>' + esc(g.nama) + '</b>" sebagai nama baru' : '<b>' + esc(g.nama) + '</b><small>' + esc(g.sumber || '') + (g.nip ? ' · ' + esc(g.nip) : '') + '</small>') + '</button>'; }).join('') : '<p>Semua nama sudah dipilih.</p>';
      saran.hidden = false; saran._h = h;
    };
    $('[name=kategori_id]', el).addEventListener('change', terapMode);
    q.addEventListener('focus', tampilSaran);
    q.addEventListener('input', function () { pilihSaran = 0; tampilSaran(); });
    q.addEventListener('keydown', function (e) {
      var h = saran._h || [];
      if (e.key === 'ArrowDown') { e.preventDefault(); pilihSaran = Math.min(h.length - 1, pilihSaran + 1); tampilSaran(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); pilihSaran = Math.max(0, pilihSaran - 1); tampilSaran(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (q.value.trim() || h.length) tambah(h[pilihSaran] || { nama: q.value.trim(), manual: true }); }
      else if (e.key === 'Escape') { saran.hidden = true; e.stopPropagation(); }
    });
    q.addEventListener('blur', function () { setTimeout(function () { saran.hidden = true; }, 180); });
    saran.addEventListener('mousedown', function (e) { var b = e.target.closest('[data-bg-pilih]'); if (!b) return; e.preventDefault(); tambah((saran._h || [])[+b.dataset.bgPilih]); });
    bg.addEventListener('input', function (e) { var i = e.target.dataset.bgJ; if (i === undefined) return; var v = String(e.target.value).replace(/[^\d]/g, ''); e.target.value = v; rincian[+i].jumlah = v ? Number(v) : ''; segarTotal(); });
    bg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.bgHapus !== undefined) { rincian.splice(+b.dataset.bgHapus, 1); gambar(); }
      else if (b.hasAttribute('data-bg-sama')) { var v = Number(String($('#bg-sama', el).value).replace(/[^\d]/g, '')) || 0; if (!v) return UI.toast('Isi jumlahnya dulu.', 'galat'); if (!rincian.length) return UI.toast('Pilih guru dulu.', 'galat'); rincian.forEach(function (r) { r.jumlah = v; }); gambar(); }
    });
    $('#bg-sama', el).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('[data-bg-sama]', el).click(); } });
    el._modeGuru = modeGuru;
    terapMode();
  },
  tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: ikon('check') + 'Simpan & lihat bukti', kelas: 'utama', aksi: function (el) {
    var p = Form.baca(el);
    if (el._modeGuru && el._modeGuru()) {
      if (!rincian.length) { UI.toast('Pilih minimal satu guru.', 'galat'); return false; }
      var kosong = rincian.filter(function (r) { return !(Number(r.jumlah) > 0); })[0];
      if (kosong) { UI.toast('Isi jumlah untuk ' + kosong.nama + '.', 'galat'); return false; }
      p.rincian = rincian.map(function (r) { return { nama: r.nama, nip: r.nip, jumlah: Number(r.jumlah) }; });
      p.jumlah = rincian.reduce(function (a, r) { return a + Number(r.jumlah); }, 0); p.penerima = '';
    }
    return simpanLalu('keluar.simpan', p, 'pengeluaran', [['trx.list', { dari: awalBulan(), sampai: hariIniISO() }], ['config.get', {}]]).then(function (x) { UI.toast('Pengeluaran ' + x.no_bukti + ' tersimpan.'); Router.muatUlang(); setTimeout(function () { BuktiKeluar.tampil(x); }, 200); return true; });
  } }] });
}
function kelolaKategori() {
  var isi = function (daftar) {
    return '<div class="baris-input"><input id="kat-baru" placeholder="Nama kategori baru, mis. Fotokopi" maxlength="60"><button class="btn utama" data-kat-tambah>' + ikon('plus') + 'Tambah</button></div>' +
      (daftar.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Kategori</th><th title="Saat dipilih, muncul isian pilih guru">Melibatkan guru</th><th>Dipakai</th><th class="angka">Total</th><th class="aksi"></th></tr></thead><tbody>' + daftar.map(function (k) {
        return '<tr class="' + (k.aktif ? '' : 'batal') + '"><td><b>' + esc(k.nama) + '</b>' + (k.aktif ? '' : ' ' + UI.lencana('Nonaktif', 'abu')) + '</td><td><label class="sakelar-kecil"><input type="checkbox" data-kat-guru="' + k.id + '"' + (k.guru ? ' checked' : '') + '> <span>' + (k.guru ? 'Ya' : 'Tidak') + '</span></label></td><td>' + k.dipakai + 'x</td><td class="angka">' + Fmt.rp(k.jumlah) + '</td>' +
          '<td class="aksi"><button class="btn-ikon" data-kat-ubah="' + k.id + '" title="Ganti nama">' + ikon('edit') + '</button><button class="btn-ikon" data-kat-aktif="' + k.id + '" title="' + (k.aktif ? 'Nonaktifkan' : 'Aktifkan') + '">' + ikon(k.aktif ? 'eye' : 'refresh') + '</button>' +
          (k.dipakai ? '' : '<button class="btn-ikon bahaya" data-kat-hapus="' + k.id + '" title="Hapus">' + ikon('trash') + '</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : UI.kosong('Belum ada kategori', 'Tambah sendiri atau klik "Isi kategori bawaan".', 'tag')) +
      '<div class="aksi-form"><button class="btn sekunder" data-kat-bawaan>' + ikon('refresh') + 'Isi kategori bawaan</button></div>' +
      '<p class="redup kecil">"Melibatkan guru" aktif: saat mencatat pengeluaran muncul isian pilih guru (bisa banyak, jumlah per guru) dan buktinya berupa daftar tanda terima. Kategori yang sudah dipakai tidak bisa dihapus, cukup dinonaktifkan.</p>';
  };
  var daftar = [];
  var muat = function (el) { return Q('keluar.kategori.list', {}, { paksa: true }).then(function (d) { daftar = d; $('.modal-isi', el.closest('.modal')).innerHTML = isi(d); }); };
  var kerja = function (aksi, p, pesan) { return T(aksi, p).then(function () { Data.setelahTulis(); UI.toast(pesan); }); };
  return UI.modal({ judul: 'Kategori pengeluaran', lebar: 'lebar', isi: '<p class="redup">Memuat…</p>', tombol: [{ teks: 'Selesai', kelas: 'utama', nilai: true }],
    saatBuka: function (el) {
      muat(el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var cari = function (id) { return daftar.filter(function (k) { return k.id === id; })[0]; }, jalan = null;
        if (b.hasAttribute('data-kat-tambah')) { var v = $('#kat-baru', el).value.trim(); if (!v) return UI.toast('Isi nama kategori.', 'galat'); jalan = kerja('keluar.kategori.simpan', { nama: v }, 'Kategori ditambahkan.'); }
        else if (b.dataset.katUbah) { var k = cari(b.dataset.katUbah), nm = prompt('Nama baru kategori:', k.nama); if (!nm || nm.trim() === k.nama) return; jalan = kerja('keluar.kategori.simpan', { id: k.id, nama: nm.trim(), aktif: k.aktif }, 'Nama kategori diperbarui.'); }
        else if (b.dataset.katAktif) { var k2 = cari(b.dataset.katAktif); jalan = kerja('keluar.kategori.simpan', { id: k2.id, nama: k2.nama, aktif: !k2.aktif }, k2.aktif ? 'Kategori dinonaktifkan.' : 'Kategori diaktifkan.'); }
        else if (b.dataset.katHapus) jalan = kerja('keluar.kategori.hapus', { id: b.dataset.katHapus }, 'Kategori dihapus.');
        else if (b.hasAttribute('data-kat-bawaan')) jalan = kerja('keluar.kategori.bawaan', {}, 'Kategori bawaan ditambahkan.');
        if (jalan) { b.disabled = true; b.classList.add('memuat'); jalan.then(function () { return muat(el); }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); }); }
      });
      el.addEventListener('change', function (e) {
        var c = e.target.closest('[data-kat-guru]'); if (!c) return;
        var k = daftar.filter(function (x) { return x.id === c.dataset.katGuru; })[0]; c.disabled = true;
        kerja('keluar.kategori.simpan', { id: k.id, nama: k.nama, aktif: k.aktif, guru: c.checked }, c.checked ? k.nama + ': isian pilih guru aktif.' : k.nama + ': isian pilih guru dimatikan.').then(function () { return muat(el); }, function (er) { c.disabled = false; c.checked = !c.checked; UI.galat(er); });
      });
      el.addEventListener('keydown', function (e) { if (e.target.id === 'kat-baru' && e.key === 'Enter') { e.preventDefault(); var t = $('[data-kat-tambah]', el); if (t) t.click(); } });
    } }).then(function () { Router.muatUlang(); });
}
Router.daftar('pengeluaran', {
  judul: 'Pengeluaran', kerangka: 'tabel',
  muat: function (st) { return [['keluar.list', { dari: st.dari || awalBulan(), sampai: st.sampai || hariIniISO(), kategori_id: st.kat || '' }], ['keluar.kategori.list', {}], ['keluar.guru.list', {}]]; },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st);
    return Promise.all(m.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], kat = h[1], guru = h[2] || [], q = (st.q || '').toLowerCase();
      var baris = d.baris.filter(function (x) { return !q || (x.no_bukti + ' ' + x.uraian + ' ' + x.penerima + ' ' + x.kategori + ' ' + x.rincian.map(function (r) { return r.nama; }).join(' ')).toLowerCase().indexOf(q) >= 0; });
      var namaKat = (kat.filter(function (k) { return k.id === d.kategori_id; })[0] || {}).nama;
      var perK = Object.keys(d.perKategori).map(function (k) { return [k, d.perKategori[k]]; }).sort(function (a, b) { return b[1] - a[1]; }), maks = perK.length ? perK[0][1] : 1;
      var h0 = '<div class="bilah-alat"><div class="kiri"><label class="fld-inline">Dari <input type="date" id="f-dari" value="' + esc(d.dari) + '"></label><label class="fld-inline">s.d. <input type="date" id="f-sampai" value="' + esc(d.sampai) + '"></label>' +
        '<div class="tab-pil"><button data-cepat="hari">Hari ini</button><button data-cepat="bulan">Bulan ini</button><button data-cepat="ta">TA aktif</button></div>' +
        '<select id="f-kat" class="pilih-kecil"><option value="">Semua kategori</option>' + kat.map(function (k) { return '<option value="' + k.id + '"' + (k.id === d.kategori_id ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select>' +
        '<label class="cari">' + ikon('search') + '<input id="q" placeholder="Cari uraian / penerima / nomor" value="' + esc(st.q || '') + '"></label></div>' +
        '<div class="kanan"><button class="btn sekunder" data-kategori>' + ikon('tag') + 'Kategori</button><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak laporan</button><button class="btn utama" data-tambah>' + ikon('plus') + 'Catat pengeluaran</button></div></div>';
      if (!kat.length) h0 += '<div class="kartu catatan">' + ikon('bulb') + '<div><b>Belum ada kategori pengeluaran.</b> Klik <a href="#" data-bawaan>isi kategori bawaan</a> (ATK, listrik, honor, dll.) atau tambah sendiri lewat tombol Kategori.</div></div>';
      h0 += '<div class="grid-kpi"><div class="kartu kpi merah"><div class="kpi-ikon">' + ikon('file') + '</div><div><small>Total pengeluaran' + (namaKat ? ' · ' + esc(namaKat) : '') + '</small><b>' + Fmt.rp(d.total) + '</b><span>' + d.jumlah + ' bukti' + (d.batal ? ' · ' + d.batal + ' batal' : '') + '</span></div></div>' +
        '<div class="kartu kpi abu"><div class="kpi-ikon">' + ikon('tag') + '</div><div><small>Kategori terbesar</small><b class="kpi-teks">' + (perK.length ? esc(perK[0][0]) : '–') + '</b><span>' + (perK.length ? Fmt.rp(perK[0][1]) : '') + '</span></div></div>' +
        '<div class="kartu kpi abu"><div class="kpi-ikon">' + ikon('clock') + '</div><div><small>Periode</small><b>' + esc(Fmt.tglPendek(d.dari)) + '</b><span>s.d. ' + esc(Fmt.tglPendek(d.sampai)) + '</span></div></div></div>';
      h0 += '<div class="grid-keluar"><div class="kartu">' + tabel([{ judul: 'Tanggal' }, { judul: 'No. bukti' }, { judul: 'Kategori' }, { judul: 'Uraian' }, { judul: 'Jumlah', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
        baris.map(function (x) {
          return '<tr class="' + (x.batal ? 'batal' : '') + '"><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td class="nowrap">' + esc(x.no_bukti) + (x.batal ? ' ' + UI.lencana('Batal', 'merah') : '') + '</td><td>' + esc(x.kategori) + '</td>' +
            '<td><b>' + esc(x.uraian) + '</b>' + '<small class="blok">' + (x.rincian.length > 1 ? 'Kepada: ' + esc(x.rincian.slice(0, 3).map(function (r) { return r.nama; }).join(', ')) + (x.rincian.length > 3 ? ' +' + (x.rincian.length - 3) + ' lainnya' : '') + ' · ' : x.penerima ? 'Kepada: ' + esc(x.penerima) + ' · ' : '') + esc(x.metode) + '</small>' + (x.batal ? '<small class="blok teks-merah">' + esc(x.batal_alasan) + '</small>' : '') + '</td><td class="angka nowrap">' + Fmt.rp(x.jumlah) + '</td>' +
            '<td class="aksi"><button class="btn-ikon" data-bukti="' + x.id + '" title="Cetak bukti">' + ikon('print') + '</button>' + (x.batal ? '' : '<button class="btn-ikon bahaya" data-batal="' + x.id + '" title="Batalkan">' + ikon('x') + '</button>') + '</td></tr>';
        }), 'Tidak ada pengeluaran pada rentang ini') + '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Per kategori</h3></div>' + (perK.length ? '<div class="batang-kat">' + perK.map(function (p) { return '<div><div class="bk-atas"><span>' + esc(p[0]) + '</span><b>' + Fmt.rp(p[1]) + '</b></div><div class="progres-mini"><i style="width:' + Math.max(3, Math.round(p[1] / maks * 100)) + '%"></i></div></div>'; }).join('') + '</div>' : '<p class="redup">Belum ada.</p>') + '</div></div>';
      ctx.el.innerHTML = h0;
      var ganti = function () { st.dari = $('#f-dari', ctx.el).value; st.sampai = $('#f-sampai', ctx.el).value; Router.muatUlang(); };
      ctx.on('change', '#f-dari', ganti); ctx.on('change', '#f-sampai', ganti);
      ctx.on('change', '#f-kat', function (e, s) { st.kat = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-cepat]', function (e, b) { rentangCepat(st, b.dataset.cepat); Router.muatUlang(); });
      ctx.on('input', '#q', debounce(function () { st.q = $('#q', ctx.el).value; Router.muatUlang(); }, 250));
      ctx.on('click', '[data-tambah]', function () { formKeluar(kat, guru); });
      ctx.on('click', '[data-kategori]', function () { kelolaKategori(); });
      ctx.on('click', '[data-bawaan]', function (e) { e.preventDefault(); simpanLalu('keluar.kategori.bawaan', {}, 'pengeluaran').then(function (r) { UI.toast(r.jumlah + ' kategori ditambahkan.'); Router.muatUlang(); }, UI.galat); });
      var cari = function (id) { return d.baris.filter(function (x) { return x.id === id; })[0]; };
      ctx.on('click', '[data-bukti]', function (e, b) { BuktiKeluar.tampil(cari(b.dataset.bukti)); });
      ctx.on('click', '[data-batal]', function (e, b) { formBatalKeluar(cari(b.dataset.batal), 'pengeluaran'); });
      ctx.on('click', '[data-excel]', function () {
        Lib.unduhExcel('Pengeluaran ' + d.dari + ' sd ' + d.sampai + '.xlsx', [{ nama: 'Pengeluaran', lebar: [12, 18, 22, 50, 26, 10, 14, 10], baris: d.baris.map(function (x) {
          return { Tanggal: x.tanggal, 'No Bukti': x.no_bukti, Kategori: x.kategori, Uraian: x.uraian, Penerima: x.penerima, Metode: x.metode, Jumlah: x.jumlah, Status: x.batal ? 'Batal' : 'Sah' };
        }) }, { nama: 'Per Kategori', baris: perK.map(function (p) { return { Kategori: p[0], Jumlah: p[1] }; }) },
          { nama: 'Rincian Guru', lebar: [18, 12, 22, 34, 22, 14], baris: [].concat.apply([], d.baris.filter(function (x) { return !x.batal; }).map(function (x) { return x.rincian.map(function (r) { return { 'No Bukti': x.no_bukti, Tanggal: x.tanggal, Kategori: x.kategori, Nama: r.nama, NIP: r.nip, Jumlah: r.jumlah }; }); })) }].filter(function (l) { return l.baris.length || l.nama !== 'Rincian Guru'; })).catch(UI.galat);
      });
      ctx.on('click', '[data-cetak]', function () {
        Q('config.get', {}).then(function (c) {
          var s = c.sekolah, sah = d.baris.filter(function (x) { return !x.batal; }).slice().reverse();
          Cetak.buka('Laporan Pengeluaran', Cetak.kop(s) + '<h1>LAPORAN PENGELUARAN KAS</h1><h2>' + esc(Fmt.tgl(d.dari)) + ' s.d. ' + esc(Fmt.tgl(d.sampai)) + (namaKat ? ' · Kategori ' + esc(namaKat) : '') + '</h2>' +
            '<table><thead><tr><th>No</th><th>Tanggal</th><th>No. Bukti</th><th>Kategori</th><th>Uraian</th><th>Dibayarkan kepada</th><th>Jumlah</th></tr></thead><tbody>' +
            (sah.length ? sah.map(function (x, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td>' + esc(x.no_bukti) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.uraian) + '</td><td>' + esc(x.penerima) + '</td><td class="kanan">' + Fmt.rp(x.jumlah) + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="tengah">Tidak ada pengeluaran</td></tr>') +
            '<tr><th colspan="6" class="kanan">TOTAL</th><th class="kanan">' + Fmt.rp(d.total) + '</th></tr></tbody></table>' +
            '<table style="width:55%"><thead><tr><th>Rekap per kategori</th><th>Jumlah</th></tr></thead><tbody>' + perK.map(function (p) { return '<tr><td>' + esc(p[0]) + '</td><td class="kanan">' + Fmt.rp(p[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
            '<p><i>Terbilang: ' + esc(terbilang(d.total)) + '</i></p>' + Cetak.ttd(s, ttdBendahara(s)), { mendatar: true });
        }, UI.galat);
      });
    });
  }
});

/* ========================================================================
   TUNGGAKAN & WHATSAPP
   ======================================================================== */
Router.daftar('tunggakan', {
  judul: 'Tunggakan & WA', kerangka: 'tabel',
  muat: function (st) {
    var tab = st.tab || 'daftar';
    if (tab === 'atur') return [['notif.pengaturan', {}]];
    if (tab === 'antrean') return [['notif.antrean', {}]];
    return [['tunggakan.list', { ta: st.ta || Sesi.boot.ta.aktif, rombel_id: st.rombel_id || '' }]];
  },
  render: function (ctx) {
    var st = ctx.st, tab = st.tab || 'daftar', m = this.muat(st)[0];
    return Q(m[0], m[1], tab === 'antrean' ? { ttl: 5000 } : null).then(function (d) {
      if (ctx.basi()) return;
      var kepala = '<div class="tab-pil tab-besar"><button data-tab="daftar" class="' + (tab === 'daftar' ? 'aktif' : '') + '">' + ikon('bell') + 'Daftar tunggakan</button><button data-tab="atur" class="' + (tab === 'atur' ? 'aktif' : '') + '">' + ikon('key') + 'Pengaturan WA</button><button data-tab="antrean" class="' + (tab === 'antrean' ? 'aktif' : '') + '">' + ikon('clock') + 'Antrean pesan</button></div>';
      ctx.on('click', '[data-tab]', function (e, b) { st.tab = b.dataset.tab; Router.muatUlang(); });
      if (tab === 'atur') return halAturWA(ctx, d, kepala);
      if (tab === 'antrean') return halAntrean(ctx, d, kepala);
      st.pilih = st.pilih || {};
      ctx.el.innerHTML = kepala + '<div class="bilah-alat"><div class="kiri"><select id="f-ta" class="pilih-kecil">' + opsiTA(d.ta) + '</select><select id="f-rombel" class="pilih-kecil"><option value="">Semua rombel</option>' + opsiRombel().map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === st.rombel_id ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>' +
        '<div class="kanan"><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak</button><button class="btn utama" data-kirim>' + ikon('bell') + 'Kirim pengingat WA (<span id="jml-pilih">0</span>)</button></div></div>' +
        '<div class="grid-kpi"><div class="kartu kpi merah"><div class="kpi-ikon">' + ikon('bell') + '</div><div><small>Total tunggakan</small><b>' + Fmt.rp(d.total) + '</b><span>' + d.baris.length + ' siswa</span></div></div>' +
        '<div class="kartu kpi abu"><div class="kpi-ikon">' + ikon('user') + '</div><div><small>Tanpa nomor WA</small><b>' + d.baris.filter(function (r) { return !r.wa; }).length + '</b><span>perlu dilengkapi di Buku Induk</span></div></div></div>' +
        '<div class="kartu">' + tabel([{ judul: '' }, { judul: 'Siswa' }, { judul: 'Kelas' }, { judul: 'Rincian tunggakan' }, { judul: 'Jumlah', kelas: 'angka' }, { judul: 'WA ortu' }, { judul: '', kelas: 'aksi' }],
          d.baris.map(function (r) {
            return '<tr><td class="cek-sel">' + (r.wa ? '<input type="checkbox" data-cek="' + r.siswa_id + '"' + (st.pilih[r.siswa_id] ? ' checked' : '') + '>' : '') + '</td><td><b>' + esc(r.nama) + '</b><small class="blok">NIS ' + esc(r.nis || '-') + '</small></td><td>' + esc(r.rombel) + '</td><td><small>' + esc(r.ringkas) + '</small></td><td class="angka">' + Fmt.rp(r.total) + '</td><td>' + (r.wa ? esc(r.hp_ortu) : UI.lencana('Belum ada', 'abu')) + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-loket="' + r.siswa_id + '" title="Buka di loket">' + ikon('cash') + '</button>' + (r.wa ? '<a class="btn-ikon" target="_blank" rel="noopener" title="Kirim manual lewat WhatsApp" href="https://wa.me/' + r.wa + '?text=' + encodeURIComponent('Yth. Orang tua/wali ' + r.nama + ' (' + r.rombel + '), tunggakan: ' + r.ringkas + ' sebesar ' + Fmt.rp(r.total) + '. Terima kasih. — ' + Sesi.boot.sekolah.nama) + '">' + ikon('bell') + '</a>' : '') + '</td></tr>';
          }), 'Tidak ada tunggakan. Semua tagihan yang jatuh tempo sudah lunas.') + '</div>';
      if (d.baris.some(function (r) { return r.wa; })) { var th = $('thead th', ctx.el); if (th) th.innerHTML = '<input type="checkbox" data-semua title="Pilih semua">'; }
      var hitung = function () { $('#jml-pilih', ctx.el).textContent = Object.keys(st.pilih).filter(function (k) { return st.pilih[k]; }).length; };
      hitung();
      ctx.on('change', '#f-ta', function (e, s) { st.ta = s.value; st.pilih = {}; Router.muatUlang(); });
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel_id = s.value; st.pilih = {}; Router.muatUlang(); });
      ctx.on('change', '[data-cek]', function (e, c) { st.pilih[c.dataset.cek] = c.checked; hitung(); });
      ctx.on('change', '[data-semua]', function (e, c) { $$('[data-cek]', ctx.el).forEach(function (x) { x.checked = c.checked; st.pilih[x.dataset.cek] = c.checked; }); hitung(); });
      ctx.on('click', '[data-loket]', function (e, b) { HST.loket = HST.loket || {}; HST.loket.siswa_id = b.dataset.loket; HST.loket.ta = d.ta; HST.loket.keranjang = {}; Router.ke('loket'); });
      ctx.on('click', '[data-kirim]', function () {
        var ids = Object.keys(st.pilih).filter(function (k) { return st.pilih[k]; });
        if (!ids.length) return UI.toast('Centang siswa yang akan diingatkan.', 'galat');
        UI.konfirmasi('Kirim pengingat WA', 'Pengingat tunggakan akan dikirim ke <b>' + ids.length + '</b> orang tua lewat antrean (jeda acak antarpesan agar nomor aman). Lanjutkan?', 'Kirim').then(function (ya) {
          if (!ya) return;
          T('notif.pengingat', { ids: ids, ta: d.ta }).then(function (r) {
            st.pilih = {}; UI.toast(r.antre + ' pesan masuk antrean' + (r.tanpaNomor.length ? '. ' + r.tanpaNomor.length + ' tanpa nomor valid.' : '.')); Router.muatUlang();
          }, UI.galat);
        });
      });
      ctx.on('click', '[data-excel]', function () {
        Lib.unduhExcel('Tunggakan ' + d.ta.replace('/', '-') + '.xlsx', [{ nama: 'Tunggakan', lebar: [30, 10, 10, 60, 14, 16], baris: d.baris.map(function (r) { return { Nama: r.nama, NIS: r.nis, Kelas: r.rombel, Rincian: r.ringkas, Jumlah: r.total, 'WA Ortu': r.hp_ortu }; }) }]).catch(UI.galat);
      });
      ctx.on('click', '[data-cetak]', function () {
        Q('config.get', {}).then(function (c) {
          var s = c.sekolah;
          Cetak.buka('Daftar Tunggakan', Cetak.kop(s) + '<h1>DAFTAR TUNGGAKAN PEMBAYARAN</h1><h2>Tahun Ajaran ' + esc(d.ta) + (st.rombel_id ? ' · Kelas ' + esc(namaRombel(st.rombel_id)) : '') + ' · per ' + esc(Fmt.hariIni()) + '</h2>' +
            '<table><thead><tr><th>No</th><th>Nama</th><th>Kelas</th><th>Rincian</th><th>Jumlah</th></tr></thead><tbody>' + d.baris.map(function (r, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.rombel) + '</td><td>' + esc(r.ringkas) + '</td><td class="kanan">' + Fmt.rp(r.total) + '</td></tr>'; }).join('') +
            '<tr><th colspan="4" class="kanan">TOTAL</th><th class="kanan">' + Fmt.rp(d.total) + '</th></tr></tbody></table>' + Cetak.ttd(s, '<div class="ttd-blok"><div>&nbsp;</div><div>Bendahara,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.bendahara_nama || '') + '</div><div>NIP. ' + esc(s.bendahara_nip || '-') + '</div></div>'));
        }, UI.galat);
      });
    });
  }
});
var LABEL_EVENT = { PEMBAYARAN_DITERIMA: 'Pembayaran diterima (otomatis setelah transaksi)', PENGINGAT_TUNGGAKAN: 'Pengingat tunggakan (dikirim dari daftar tunggakan)' };
function halAturWA(ctx, d, kepala) {
  var admin = adminKah();
  ctx.el.innerHTML = kepala + '<div class="grid-dua"><div class="kartu"><div class="kartu-kepala"><h3>Notifikasi WhatsApp (Fonnte)</h3></div>' +
    '<label class="cek saklar"><input type="checkbox" id="wa_aktif"' + (d.wa_aktif ? ' checked' : '') + '> <span><b>Aktifkan WhatsApp</b> — saklar utama semua pesan</span></label>' +
    Object.keys(d.template).map(function (k) {
      return '<div class="blok-template"><label class="cek"><input type="checkbox" data-matriks="' + k + '"' + (d.matriks[k] ? ' checked' : '') + '> <span><b>' + esc(LABEL_EVENT[k] || k) + '</b></span></label>' +
        '<textarea rows="5" data-template="' + k + '">' + esc(d.template[k]) + '</textarea><div class="chip-daftar">' + d.variabel[k].map(function (v) { return '<button class="chip" data-sisip="' + k + '" data-var="{' + v + '}">{' + v + '}</button>'; }).join('') + '</div></div>';
    }).join('') +
    '<div class="form-grid"><label class="fld sepertiga"><span>Pesan per menit</span><input type="number" id="per_menit" min="1" max="20" value="' + d.per_menit + '"></label><label class="fld sepertiga"><span>Jeda min (detik)</span><input type="number" id="jeda_min" min="2" max="30" value="' + d.jeda_min + '"></label><label class="fld sepertiga"><span>Jeda maks (detik)</span><input type="number" id="jeda_maks" min="2" max="60" value="' + d.jeda_maks + '"></label></div>' +
    '<div class="aksi-form"><button class="btn utama" data-simpan>' + ikon('check') + 'Simpan pengaturan</button></div></div>' +
    '<div class="kolom-samping"><div class="kartu"><div class="kartu-kepala"><h3>' + ikon('key') + ' Token Fonnte</h3></div>' +
    '<p>Status: ' + (d.token.ada ? UI.lencana('Tersimpan', 'hijau') + ' <code>' + esc(d.token.samar) + '</code>' : UI.lencana('Belum diisi', 'merah')) + '</p>' +
    (admin ? '<label class="fld"><span>Token baru</span><input type="password" id="token" autocomplete="new-password" placeholder="Kosongkan bila tidak diganti"><small>Token disimpan di Script Properties server, tidak di Google Sheets, dan tidak pernah ditampilkan utuh.</small></label>' +
      '<div class="aksi-form"><button class="btn sekunder" data-simpan-token>Simpan token</button>' + (d.token.ada ? '<button class="btn sekunder bahaya-teks" data-hapus-token>Hapus token</button>' : '') + '</div>' +
      '<hr><label class="fld"><span>Kirim pesan uji ke nomor</span><input id="hp-uji" inputmode="tel" placeholder="08…"></label><button class="btn sekunder" data-uji>' + ikon('bell') + 'Kirim uji</button>'
      : '<div class="catatan-peran">' + ikon('info') + '<span>Token hanya dapat diganti oleh Administrator.</span></div>') +
    '</div><div class="kartu"><h3>Cara kerja</h3><p class="teks kecil">Pesan tidak dikirim saat Anda menekan tombol. Pesan masuk <b>antrean</b> lalu dikirim server satu per satu dengan jeda acak ' + d.jeda_min + '–' + d.jeda_maks + ' detik agar nomor WhatsApp sekolah tidak diblokir. Nomor disimpan 08… dan dikirim 62….</p></div></div></div>';
  var bacaForm = function () {
    var o = { wa_aktif: $('#wa_aktif', ctx.el).checked, matriks: {}, template: {}, per_menit: $('#per_menit', ctx.el).value, jeda_min: $('#jeda_min', ctx.el).value, jeda_maks: $('#jeda_maks', ctx.el).value };
    $$('[data-matriks]', ctx.el).forEach(function (c) { o.matriks[c.dataset.matriks] = c.checked; });
    $$('[data-template]', ctx.el).forEach(function (t) { o.template[t.dataset.template] = t.value; });
    return o;
  };
  ctx.on('click', '[data-sisip]', function (e, b) {
    var t = $('[data-template="' + b.dataset.sisip + '"]', ctx.el), p = t.selectionStart || t.value.length;
    t.value = t.value.slice(0, p) + b.dataset.var + t.value.slice(t.selectionEnd || p); t.focus(); t.selectionStart = t.selectionEnd = p + b.dataset.var.length;
  });
  var simpan = function (ekstra, b) {
    b.disabled = true;
    return simpanLalu('notif.simpan', Object.assign(bacaForm(), ekstra || {}), 'tunggakan').then(function () { UI.toast('Pengaturan WA tersimpan.'); Router.muatUlang(); }, function (er) { b.disabled = false; UI.galat(er); });
  };
  ctx.on('click', '[data-simpan]', function (e, b) { simpan({}, b); });
  ctx.on('click', '[data-simpan-token]', function (e, b) { var v = $('#token', ctx.el).value.trim(); if (!v) return UI.toast('Isi token baru dulu.', 'galat'); simpan({ token: v }, b); });
  ctx.on('click', '[data-hapus-token]', function (e, b) { UI.konfirmasi('Hapus token Fonnte', 'Pengiriman WA berhenti sampai token baru diisi.', 'Hapus', true).then(function (ya) { if (ya) simpan({ token: '__HAPUS__' }, b); }); });
  ctx.on('click', '[data-uji]', function (e, b) {
    b.disabled = true;
    T('notif.uji', { hp: $('#hp-uji', ctx.el).value }).then(function () { b.disabled = false; UI.toast('Pesan uji masuk antrean. Lihat tab Antrean pesan.'); }, function (er) { b.disabled = false; UI.galat(er); });
  });
}
function halAntrean(ctx, d, kepala) {
  var h = d.hitung, warna = { Antri: 'biru', Proses: 'kuning', Terkirim: 'hijau', Gagal: 'merah', Batal: 'abu' };
  ctx.el.innerHTML = kepala + '<div class="bilah-alat"><div class="kiri">' + ['Antri', 'Proses', 'Terkirim', 'Gagal', 'Batal'].map(function (s) { return UI.lencana(s + ': ' + (h[s] || 0), warna[s]); }).join(' ') + '</div>' +
    '<div class="kanan"><button class="btn sekunder" data-segar>' + ikon('refresh') + 'Segarkan</button>' + (h.Gagal ? '<button class="btn sekunder" data-ulang>Ulangi yang gagal</button>' : '') + (h.Antri ? '<button class="btn sekunder bahaya-teks" data-batal>Batalkan antrean</button><button class="btn utama" data-kuras>Kirim sekarang</button>' : '') + '</div></div>' +
    '<div class="kartu">' + tabel([{ judul: 'Dibuat' }, { judul: 'Tujuan' }, { judul: 'Jenis' }, { judul: 'Pesan' }, { judul: 'Status' }, { judul: '', kelas: 'aksi' }],
      d.baris.map(function (r) {
        return '<tr><td class="nowrap">' + esc(r.dibuat) + '</td><td><b>' + esc(r.nama) + '</b><small class="blok">' + esc(r.tujuan) + '</small></td><td><small>' + esc(r.event) + '</small></td><td><small class="potong" title="' + esc(r.pesan) + '">' + esc(r.pesan) + '</small></td>' +
          '<td>' + UI.lencana(r.status, warna[r.status]) + (r.galat ? '<small class="blok redup">' + esc(r.galat) + '</small>' : '') + (r.dikirim && r.status === 'Terkirim' ? '<small class="blok redup">' + esc(r.dikirim) + '</small>' : '') + '</td>' +
          '<td class="aksi">' + (r.status === 'Gagal' ? '<button class="btn-ikon" data-ulang-id="' + r.id + '" title="Ulangi">' + ikon('refresh') + '</button>' : '') + '</td></tr>';
      }), 'Antrean kosong') + '</div>';
  var jalan = function (aksi, p, pesan) { return T(aksi, p || {}).then(function (r) { UI.toast(pesan(r)); Data.ambil('notif.antrean', {}, { paksa: true }).then(function () { Router.muatUlang(); }); }, UI.galat); };
  ctx.on('click', '[data-segar]', function () { Data.ambil('notif.antrean', {}, { paksa: true }).then(function () { Router.muatUlang(); }, UI.galat); });
  ctx.on('click', '[data-ulang]', function () { jalan('notif.ulang', {}, function (r) { return r.jumlah + ' pesan diantrekan ulang.'; }); });
  ctx.on('click', '[data-ulang-id]', function (e, b) { jalan('notif.ulang', { id: b.dataset.ulangId }, function () { return 'Pesan diantrekan ulang.'; }); });
  ctx.on('click', '[data-batal]', function () { UI.konfirmasi('Batalkan antrean', 'Semua pesan berstatus Antri tidak akan dikirim.', 'Batalkan', true).then(function (ya) { if (ya) jalan('notif.batal', {}, function (r) { return r.jumlah + ' pesan dibatalkan.'; }); }); });
  ctx.on('click', '[data-kuras]', function (e, b) { b.disabled = true; jalan('notif.kuras', {}, function (r) { return r.demo ? r.terkirim + ' pesan ditandai terkirim (simulasi mode demo).' : r.alasan ? r.alasan : r.terkirim + ' terkirim, ' + r.gagal + ' gagal, sisa ' + r.sisa + ' dikirim otomatis.'; }); });
}

/* ========================================================================
   TARIF BIAYA
   ======================================================================== */
Router.daftar('tarif', {
  judul: 'Tarif Biaya', kerangka: 'tabel',
  muat: function (st) { return [['tarif.list', { ta: st.ta || Sesi.boot.ta.aktif }]]; },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st)[0], ta = m[1].ta;
    return Q(m[0], m[1]).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = '<div class="bilah-alat"><div class="kiri"><select id="f-ta" class="pilih-kecil">' + opsiTA(ta) + '</select><span class="redup">' + d.length + ' jenis biaya</span></div>' +
        '<div class="kanan"><button class="btn sekunder" data-salin>' + ikon('file') + 'Salin dari TA lain</button><button class="btn utama" data-tambah>' + ikon('plus') + 'Tarif baru</button></div></div>' +
        '<div class="kartu">' + tabel([{ judul: 'Nama biaya' }, { judul: 'Kategori' }, { judul: 'Jenis' }, { judul: 'Berlaku' }, { judul: 'Nominal', kelas: 'angka' }, { judul: 'Jatuh tempo' }, { judul: 'Terkumpul', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          d.map(function (t) {
            return '<tr class="' + (t.aktif ? '' : 'batal') + '"><td><b>' + esc(t.nama) + '</b>' + (t.aktif ? '' : ' ' + UI.lencana('Nonaktif', 'abu')) + '</td><td>' + esc(t.kategori) + '</td><td>' + (t.bulanan ? UI.lencana('Bulanan', 'biru') : UI.lencana('Sekali bayar', 'ungu')) + '</td><td>' + (t.tingkat ? 'Kelas ' + esc(t.tingkat) : 'Semua kelas') + '</td>' +
              '<td class="angka">' + Fmt.rp(t.nominal) + (t.bulanan ? '<small class="blok redup">' + Fmt.rp(t.nominal * 12) + '/tahun</small>' : '') + '</td><td>' + (t.bulanan ? 'Tiap bulan' : esc(t.jatuh_tempo ? Fmt.tglPendek(t.jatuh_tempo) : '-')) + '</td><td class="angka">' + Fmt.rp(t.terkumpul) + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-ubah="' + t.id + '">' + ikon('edit') + '</button><button class="btn-ikon bahaya" data-hapus="' + t.id + '">' + ikon('trash') + '</button></td></tr>';
          }), 'Belum ada tarif di TA ' + ta + '. Tambahkan atau salin dari TA lain.') + '</div>' +
        '<div class="catatan-peran">' + ikon('info') + '<span>Tarif bulanan ditagih Juli s.d. Juni. Tunggakan dihitung sampai bulan berjalan; biaya sekali bayar dihitung setelah jatuh tempo.</span></div>';
      var cari = function (id) { return d.filter(function (t) { return t.id === id; })[0]; };
      ctx.on('change', '#f-ta', function (e, s) { st.ta = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-tambah]', function () { formTarif(null, ta); });
      ctx.on('click', '[data-ubah]', function (e, b) { formTarif(cari(b.dataset.ubah), ta); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var t = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus tarif', 'Hapus tarif <b>' + esc(t.nama) + '</b>? Tarif yang sudah punya pembayaran tidak bisa dihapus (nonaktifkan saja).', 'Hapus', true).then(function (ya) {
          if (ya) simpanLalu('tarif.hapus', { id: t.id }, 'tarif').then(function () { UI.toast('Tarif dihapus.'); Router.muatUlang(); }, UI.galat);
        });
      });
      ctx.on('click', '[data-salin]', function () {
        var lain = Sesi.boot.ta.daftar.filter(function (x) { return x !== ta; });
        UI.modal({ judul: 'Salin tarif ke TA ' + ta, isi: Form.html([{ k: 'dari', label: 'Salin dari tahun ajaran', tipe: 'select', opsi: lain, bawaan: lain[lain.length - 1] }]) + '<p class="teks kecil">Tarif yang namanya sudah ada di TA ' + esc(ta) + ' dilewati. Jatuh tempo digeser satu tahun.</p>',
          tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Salin', kelas: 'utama', aksi: function (el) {
            return simpanLalu('tarif.salin', { dari: Form.baca(el).dari, ke: ta }, 'tarif').then(function (r) { UI.toast(r.jumlah + ' tarif disalin.'); Router.muatUlang(); return true; });
          } }] });
      });
    });
  }
});
function formTarif(t, ta) {
  var v = t ? Object.assign({}, t, { bulanan: t.bulanan ? '1' : '0', aktif: t.aktif }) : { bulanan: '1', kategori: 'SPP', aktif: true };
  return UI.modal({ judul: t ? 'Ubah tarif' : 'Tarif baru · TA ' + ta, isi: Form.html([
    { k: 'nama', label: 'Nama biaya', wajib: true, placeholder: 'Mis. SPP, Uang Komite, Ujian Semester', lebar: 'setengah' },
    { k: 'kategori', label: 'Kategori', tipe: 'select', opsi: ['SPP', 'Komite', 'Ujian', 'Seragam', 'Kegiatan', 'Lainnya'], lebar: 'setengah' },
    { k: 'nominal', label: 'Nominal (Rp)', wajib: true, tipe: 'number', lebar: 'setengah' },
    { k: 'bulanan', label: 'Jenis', tipe: 'select', opsi: [['1', 'Bulanan (Juli–Juni)'], ['0', 'Sekali bayar']], lebar: 'setengah' },
    { k: 'jatuh_tempo', label: 'Jatuh tempo (sekali bayar)', tipe: 'date', lebar: 'setengah' },
    { k: 'tingkat', label: 'Berlaku untuk', tipe: 'select', opsi: [['', 'Semua kelas'], ['X', 'Kelas X'], ['XI', 'Kelas XI'], ['XII', 'Kelas XII']], lebar: 'setengah' },
    { k: 'aktif', label: 'Aktif (ditagihkan)', tipe: 'check' }
  ], v), tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
    var f = Form.baca(el); f.id = t ? t.id : ''; f.ta = ta; f.bulanan = f.bulanan === '1';
    return simpanLalu('tarif.simpan', f, 'tarif').then(function () { UI.toast('Tarif tersimpan.'); Router.muatUlang(); return true; });
  } }] });
}

/* ========================================================================
   DISPENSASI & BEASISWA (v2.5): penerima, kriteria, rekapitulasi
   ======================================================================== */
var JENIS_DISP = [['akademik', 'Beasiswa Akademik'], ['non_akademik', 'Beasiswa Non-Akademik'], ['yatim', 'Anak Yatim/Piatu'], ['saudara', 'Saudara Kandung (orang tua sama)'], ['lainnya', 'Lainnya']];
function labelPot(tipe, nilai) { return tipe === 'nominal' ? Fmt.rp(nilai) : (Number(nilai) >= 100 ? 'Bebas 100%' : String(nilai).replace('.', ',') + '%'); }
function lencanaDisp(x) {
  if (x.status === 'batal') return UI.lencana('Dibatalkan', 'abu');
  if (x.status === 'dipindah') return UI.lencana('Hak dipindah', 'ungu');
  if (x.status === 'selesai') return UI.lencana('Berakhir', 'abu');
  if (!x.berlaku) return x.mulai > hariIniISO() ? UI.lencana('Belum mulai', 'biru') : UI.lencana('Lewat masa', 'abu');
  return UI.lencana('Berlaku', 'hijau');
}
Router.daftar('dispensasi', {
  judul: 'Dispensasi & Beasiswa', kerangka: 'tabel',
  muat: function (st) {
    var tab = st.tab || 'penerima';
    if (tab === 'kriteria') return [['disp.kriteria.list', {}]];
    if (tab === 'rekap') return [['disp.rekap', { ta: st.ta || Sesi.boot.ta.aktif }]];
    return [['disp.list', { status: 'semua' }], ['disp.kriteria.list', {}], ['siswa.list', { rombel_id: '', status: 'aktif' }], ['tarif.list', { ta: Sesi.boot.ta.aktif }]];
  },
  render: function (ctx) {
    var st = ctx.st, tab = st.tab || 'penerima', m = this.muat(st);
    return Promise.all(m.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var kepala = '<div class="tab-pil tab-besar">' + [['penerima', 'users', 'Penerima'], ['rekap', 'chart', 'Rekapitulasi'], ['kriteria', 'tag', 'Master kriteria']].map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'aktif' : '') + '">' + ikon(t[1]) + t[2] + '</button>'; }).join('') + '</div>';
      ctx.on('click', '[data-tab]', function (e, b) { st.tab = b.dataset.tab; Router.muatUlang(); });
      if (tab === 'kriteria') return halKriteriaDisp(ctx, h[0], kepala);
      if (tab === 'rekap') return halRekapDisp(ctx, h[0], kepala);
      return halPenerimaDisp(ctx, h[0], h[1], h[2], h[3], kepala);
    });
  }
});

function halPenerimaDisp(ctx, rows, kriteria, siswa, tarif, kepala) {
  var st = ctx.st, q = (st.q || '').toLowerCase(), f = st.f || 'berlaku';
  var hitung = { berlaku: 0, semua: rows.length, selesai: 0 };
  rows.forEach(function (x) { if (x.berlaku) hitung.berlaku++; else if (x.status !== 'aktif') hitung.selesai++; });
  var tampil = rows.filter(function (x) {
    if (f === 'berlaku' && !x.berlaku) return false;
    if (f === 'selesai' && x.status === 'aktif') return false;
    return !q || (x.siswa_nama + ' ' + x.nis + ' ' + x.rombel + ' ' + x.kriteria_nama + ' ' + x.no_sk).toLowerCase().indexOf(q) >= 0;
  });
  var h = kepala + '<div class="bilah-alat"><div class="kiri"><div class="tab-pil">' + [['berlaku', 'Berlaku'], ['selesai', 'Berakhir/batal'], ['semua', 'Semua']].map(function (t) {
      return '<button data-f="' + t[0] + '" class="' + (f === t[0] ? 'aktif' : '') + '">' + t[1] + ' <small>' + hitung[t[0]] + '</small></button>'; }).join('') + '</div>' +
    '<label class="cari">' + ikon('search') + '<input id="q" placeholder="Cari nama, rombel, kriteria, No. SK" value="' + esc(st.q || '') + '"></label></div>' +
    '<div class="kanan"><button class="btn utama" data-tetapkan>' + ikon('plus') + 'Tetapkan penerima</button></div></div>';
  if (!kriteria.length) h += '<div class="kartu catatan">' + ikon('bulb') + '<div><b>Belum ada kriteria keringanan.</b> Buka tab <a href="#" data-ke-kriteria>Master kriteria</a> lalu isi kriteria bawaan atau buat sendiri.</div></div>';
  h += '<div class="kartu">' + tabel([{ judul: 'Siswa' }, { judul: 'Kriteria' }, { judul: 'Potongan' }, { judul: 'Tagihan dibebaskan' }, { judul: 'Masa berlaku' }, { judul: 'SK / catatan' }, { judul: 'Status' }, { judul: '', kelas: 'aksi' }],
    tampil.map(function (x) {
      return '<tr class="' + (x.status === 'batal' ? 'batal' : '') + '"><td class="kol-siswa"><b>' + esc(x.siswa_nama) + '</b><small class="blok redup">' + esc(x.rombel) + ' · NIS ' + esc(x.nis || '-') + (x.status_siswa !== 'aktif' ? ' · ' + esc(x.status_siswa) : '') + '</small></td>' +
        '<td class="kol-kriteria">' + esc(x.kriteria_nama) + (x.satu_keluarga ? '<small class="blok redup">1 per keluarga</small>' : '') + '</td>' +
        '<td class="nowrap"><b>' + esc(x.label) + '</b></td><td><div class="chip-daftar rapat">' + x.tarif.map(function (t) { return '<span class="chip">' + esc(t.nama) + '</span>'; }).join('') + '</div></td>' +
        '<td class="nowrap">' + esc(Fmt.tglPendek(x.mulai)) + ' – ' + (x.sampai ? esc(Fmt.tglPendek(x.sampai)) : 'seterusnya') + '</td>' +
        '<td class="kol-sk"><small>' + (x.no_sk ? 'SK ' + esc(x.no_sk) : '') + (x.lampiran ? ' <a class="tautan" href="' + esc(x.lampiran) + '" target="_blank" rel="noopener">lampiran</a>' : '') + (x.catatan ? '<span class="blok redup">' + esc(x.catatan) + '</span>' : '') + (x.akhir_alasan ? '<span class="blok redup">' + esc(x.akhir_alasan) + '</span>' : '') + '</small></td>' +
        '<td>' + lencanaDisp(x) + '</td><td class="aksi">' + (x.status === 'aktif' ? '<button class="btn-ikon" data-ubah="' + x.id + '" title="Ubah">' + ikon('edit') + '</button><button class="btn-ikon" data-akhiri="' + x.id + '" title="Akhiri">' + ikon('clock') + '</button>' : '') +
        (x.status !== 'batal' ? '<button class="btn-ikon bahaya" data-batal-disp="' + x.id + '" title="Batalkan (salah input)">' + ikon('x') + '</button>' : '') + '</td></tr>';
    }), f === 'berlaku' ? 'Belum ada penerima dispensasi yang berlaku' : 'Tidak ada data') + '</div>';
  ctx.el.innerHTML = h;
  var cari = function (id) { return rows.filter(function (x) { return x.id === id; })[0]; };
  ctx.on('click', '[data-f]', function (e, b) { st.f = b.dataset.f; Router.muatUlang(); });
  ctx.on('input', '#q', debounce(function () { st.q = $('#q', ctx.el).value; Router.muatUlang(); }, 250));
  ctx.on('click', '[data-ke-kriteria]', function (e) { e.preventDefault(); st.tab = 'kriteria'; Router.muatUlang(); });
  ctx.on('click', '[data-tetapkan]', function () { formDispensasi(null, kriteria, siswa, tarif); });
  ctx.on('click', '[data-ubah]', function (e, b) { formDispensasi(cari(b.dataset.ubah), kriteria, siswa, tarif); });
  ctx.on('click', '[data-akhiri]', function (e, b) {
    var x = cari(b.dataset.akhiri);
    UI.modal({ judul: 'Akhiri dispensasi', isi: '<p class="teks"><b>' + esc(x.kriteria_nama) + '</b> untuk <b>' + esc(x.siswa_nama) + '</b> diakhiri. Potongan sampai tanggal berakhir tetap dihitung; tagihan sesudahnya kembali normal.</p>' +
      Form.html([{ k: 'tanggal', label: 'Berakhir pada', tipe: 'date', bawaan: hariIniISO(), lebar: 'setengah' }, { k: 'alasan', label: 'Alasan', wajib: true, placeholder: 'Mis. nilai turun, sudah lulus, mengundurkan diri' }]),
      tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Akhiri', kelas: 'utama', aksi: function (el) {
        var v = Form.baca(el); return simpanLalu('disp.akhiri', { id: x.id, tanggal: v.tanggal, alasan: v.alasan }, 'dispensasi').then(function () { UI.toast('Dispensasi diakhiri.'); Router.muatUlang(); return true; });
      } }] });
  });
  ctx.on('click', '[data-batal-disp]', function (e, b) {
    var x = cari(b.dataset.batalDisp);
    UI.modal({ judul: 'Batalkan penetapan', isi: '<p class="teks">Pakai ini bila penetapan <b>salah input</b>. Potongan untuk <b>' + esc(x.siswa_nama) + '</b> dihapus dari semua bulan sehingga tagihannya kembali penuh. Riwayat tetap tersimpan.</p>' +
      Form.html([{ k: 'alasan', label: 'Alasan pembatalan', wajib: true }]),
      tombol: [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }, { teks: 'Batalkan penetapan', kelas: 'bahaya', aksi: function (el) {
        return simpanLalu('disp.batal', { id: x.id, alasan: Form.baca(el).alasan }, 'dispensasi').then(function () { UI.toast('Penetapan dibatalkan.'); Router.muatUlang(); return true; });
      } }] });
  });
}

/* Form penetapan: pilih siswa (cari), kriteria, centang banyak tagihan, masa berlaku, SK */
function formDispensasi(x, kriteria, siswa, tarif) {
  var rb = petaRombel(), aktifK = kriteria.filter(function (k) { return k.aktif || (x && k.id === x.kriteria_id); });
  if (!aktifK.length) return UI.toast('Buat kriteria keringanan dulu di tab Master kriteria.', 'galat');
  var tarifAktif = tarif.filter(function (t) { return t.aktif; }), pilihT = {};
  if (x) x.tarif.forEach(function (t) { var m = tarifAktif.filter(function (a) { return a.id === t.id || a.nama.toLowerCase() === t.nama.toLowerCase(); })[0]; pilihT[m ? m.id : t.id] = 1; if (!m) tarifAktif.push({ id: t.id, nama: t.nama, nominal: 0, bulanan: false, lama: true }); });
  var siswaId = x ? x.siswa_id : '', cekTerakhir = null, pindah = false;
  var isi = '<div class="form-grid">' +
    '<label class="fld penuh"><span>Siswa <b class="wjb">*</b></span>' + (x ? '<input value="' + esc(x.siswa_nama + ' · ' + x.rombel) + '" readonly>' :
      '<div class="kotak-cari dlm-form">' + ikon('search') + '<input id="cari-sw" placeholder="Ketik nama, NIS, atau NISN…" autocomplete="off"></div><div id="hasil-sw" class="hasil-cari"></div>') +
    '<input type="hidden" name="siswa_id" value="' + esc(siswaId) + '"><em class="pesan-galat"></em></label>' +
    '<label class="fld penuh"><span>Kriteria keringanan <b class="wjb">*</b></span><select name="kriteria_id"><option value="">-- Pilih kriteria --</option>' + aktifK.map(function (k) {
      return '<option value="' + k.id + '"' + (x && x.kriteria_id === k.id ? ' selected' : '') + '>' + esc(k.nama) + ' · ' + esc(labelPot(k.tipe, k.nilai)) + (k.satu_keluarga ? ' · 1 per keluarga' : '') + '</option>'; }).join('') + '</select><em class="pesan-galat"></em></label>' +
    '<div id="info-kel" class="penuh"></div>' +
    '<div class="fld penuh" data-fld="tarif_ids"><span>Tagihan yang diberi keringanan <b class="wjb">*</b> <small class="redup">(boleh lebih dari satu)</small></span><div class="cek-tagihan">' +
      (tarifAktif.length ? tarifAktif.map(function (t) { return '<label class="cek-kartu"><input type="checkbox" data-tarif="' + t.id + '"' + (pilihT[t.id] ? ' checked' : '') + '><span><b>' + esc(t.nama) + '</b><small>' + (t.lama ? 'dari TA lain' : Fmt.rp(t.nominal) + (t.bulanan ? ' / bulan' : ' sekali')) + '</small></span></label>'; }).join('') : '<p class="redup">Belum ada tarif di TA aktif. Atur di menu Tarif Biaya.</p>') +
    '</div><em class="pesan-galat"></em></div>' +
    '<div id="pratinjau-pot" class="penuh"></div>' +
    '</div>' + Form.html([
      { k: 'mulai', label: 'Berlaku mulai', tipe: 'date', wajib: true, lebar: 'setengah', bawaan: x ? x.mulai : hariIniISO().slice(0, 8) + '01' },
      { k: 'sampai', label: 'Berlaku sampai', tipe: 'date', lebar: 'setengah', bantuan: 'Kosongkan bila tanpa batas', bawaan: x ? x.sampai : '' },
      { k: 'no_sk', label: 'Nomor SK / surat keterangan', lebar: 'setengah', placeholder: '421.3/012/SMA.1/2026', bawaan: x ? x.no_sk : '' },
      { k: 'lampiran', label: 'Tautan lampiran SK (Google Drive)', lebar: 'setengah', placeholder: 'https://drive.google.com/…', bawaan: x ? x.lampiran : '' },
      { k: 'catatan', label: 'Catatan', tipe: 'textarea', baris: 2, bawaan: x ? x.catatan : '' }
    ]);
  return UI.modal({ judul: x ? 'Ubah dispensasi · ' + x.siswa_nama : 'Tetapkan penerima dispensasi', lebar: 'lebar', isi: isi,
    saatBuka: function (el) {
      var selK = $('[name=kriteria_id]', el), info = $('#info-kel', el), pv = $('#pratinjau-pot', el);
      var kSel = function () { return kriteria.filter(function (k) { return k.id === selK.value; })[0]; };
      var pratinjau = function () {
        var k = kSel(), tt = tarifAktif.filter(function (t) { return $('[data-tarif="' + t.id + '"]', el).checked && !t.lama; });
        if (!k || !tt.length) { pv.innerHTML = ''; return; }
        pv.innerHTML = '<div class="pratinjau-pot">' + tt.map(function (t) {
          var p = k.tipe === 'nominal' ? Math.min(t.nominal, k.nilai) : Math.round(t.nominal * Math.min(100, k.nilai) / 100), sisa = t.nominal - p;
          return '<div><span>' + esc(t.nama) + (t.bulanan ? ' / bulan' : '') + '</span><span><s>' + Fmt.rp(t.nominal) + '</s> → <b>' + (sisa === 0 ? 'Lunas (Bebas)' : Fmt.rp(sisa)) + '</b></span></div>';
        }).join('') + '</div>';
      };
      var cekKel = function () {
        var k = kSel(), sid = $('[name=siswa_id]', el).value; pindah = false;
        if (!k || !sid) { info.innerHTML = ''; return; }
        if (!k.satu_keluarga) { info.innerHTML = ''; return; }
        info.innerHTML = '<p class="redup kecil">Memeriksa data keluarga…</p>';
        Q('disp.cek', { siswa_id: sid, id: x ? x.id : '' }).then(function (c) {
          cekTerakhir = c;
          if (!c.kunci) { info.innerHTML = '<div class="pita-peringatan dalam merah">' + ikon('info') + '<span><b>No. KK dan nama orang tua kosong.</b> Aturan 1 siswa per keluarga tidak bisa diperiksa. Lengkapi No. KK ' + esc(c.siswa.nama) + ' di Buku Induk dulu.</span></div>'; return; }
          var lain = c.pemegang.filter(function (p) { return !p.sendiri; }), aktif = lain.filter(function (p) { return p.aktif; });
          var sdr = c.saudara.length ? 'Saudara terdaftar: ' + c.saudara.map(function (s) { return esc(s.nama) + ' (' + esc(s.rombel) + (s.status !== 'aktif' ? ', ' + esc(s.status) : '') + ')'; }).join(', ') + '.' : 'Tidak ada saudara lain yang terdaftar.';
          var dasar = 'Dicocokkan berdasarkan <b>' + esc(c.dasar) + '</b>' + (c.dasar === 'No. KK' ? '' : ' karena No. KK kosong. Sebaiknya lengkapi No. KK di Buku Induk') + '. ';
          if (aktif.length) info.innerHTML = '<div class="pita-peringatan dalam merah">' + ikon('lock') + '<span><b>Diblokir.</b> Keringanan keluarga ini sudah diterima <b>' + esc(aktif[0].nama) + '</b> (' + esc(aktif[0].rombel) + ') yang masih aktif. Maksimal 1 siswa aktif per keluarga. ' + dasar + '</span></div>';
          else if (lain.length) {
            info.innerHTML = '<div class="pita-peringatan dalam">' + ikon('swap') + '<span>Hak keringanan keluarga ini masih tercatat pada <b>' + esc(lain[0].nama) + '</b> yang sudah <b>' + esc(lain[0].status_siswa) + '</b>. ' + dasar +
              '<label class="cek"><input type="checkbox" id="pindah-hak"> <span>Pindahkan hak ke ' + esc(c.siswa.nama) + ' (penetapan lama otomatis berakhir dan tercatat di Audit)</span></label></span></div>';
            $('#pindah-hak', el).addEventListener('change', function (e) { pindah = e.target.checked; });
          } else info.innerHTML = '<div class="pita-peringatan dalam hijau">' + ikon('check') + '<span>Belum ada saudara yang menerima keringanan ini. ' + dasar + sdr + '</span></div>';
        }, function (er) { info.innerHTML = '<div class="pita-peringatan dalam merah">' + ikon('info') + '<span>' + esc(er.message) + '</span></div>'; });
      };
      selK.addEventListener('change', function () { cekKel(); pratinjau(); });
      el.addEventListener('change', function (e) { if (e.target.matches('[data-tarif]')) pratinjau(); });
      var cariEl = $('#cari-sw', el);
      if (cariEl) {
        var kotak = $('#hasil-sw', el);
        cariEl.addEventListener('input', function () {
          var q = cariEl.value.trim().toLowerCase(); $('[name=siswa_id]', el).value = ''; info.innerHTML = '';
          if (q.length < 2) { kotak.innerHTML = ''; return; }
          var r = siswa.filter(function (s) { return (s.nama + ' ' + s.nis + ' ' + s.nisn).toLowerCase().indexOf(q) >= 0; }).slice(0, 7);
          kotak.innerHTML = r.length ? r.map(function (s) { return '<button type="button" class="item-cari" data-sw="' + s.id + '"><b>' + esc(s.nama) + '</b><small>' + esc((rb[s.rombel_id] || {}).nama || '-') + ' · NIS ' + esc(s.nis || '-') + '</small></button>'; }).join('') : '<p class="redup kecil">Tidak ditemukan.</p>';
        });
        cariEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = $('[data-sw]', kotak); if (b) b.click(); } });
        kotak.addEventListener('click', function (e) {
          var b = e.target.closest('[data-sw]'); if (!b) return;
          var s = siswa.filter(function (y) { return y.id === b.dataset.sw; })[0];
          $('[name=siswa_id]', el).value = s.id; cariEl.value = s.nama + ' · ' + ((rb[s.rombel_id] || {}).nama || '-'); kotak.innerHTML = ''; cekKel();
        });
      }
      cekKel(); pratinjau();
    },
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: ikon('check') + (x ? 'Simpan perubahan' : 'Tetapkan'), kelas: 'utama', aksi: function (el) {
      var v = Form.baca(el); v.tarif_ids = $$('[data-tarif]:checked', el).map(function (c) { return c.dataset.tarif; });
      if (!v.siswa_id) return Promise.reject(Object.assign(new Error('Pilih siswa dari hasil pencarian.'), { fields: { siswa_id: 'Pilih siswa' } }));
      if (!v.tarif_ids.length) return Promise.reject(Object.assign(new Error('Centang minimal satu tagihan.'), { fields: { tarif_ids: 'Pilih tagihan' } }));
      if (pindah) v.pindah_hak = true;
      if (x) v.id = x.id;
      return simpanLalu('disp.simpan', v, 'dispensasi', [['spp.siswa', { siswa_id: v.siswa_id, ta: Sesi.boot.ta.aktif }]]).then(function (r) {
        UI.toast((x ? 'Perubahan disimpan' : r.siswa_nama + ' ditetapkan sebagai penerima ' + r.kriteria_nama) + '.'); Router.muatUlang(); return true;
      });
    } }] });
}

function halKriteriaDisp(ctx, rows, kepala) {
  var h = kepala + '<div class="bilah-alat"><div class="kiri"><span class="redup">Kriteria menentukan besar potongan. Potongan disalin ke penerima saat ditetapkan, jadi mengubah kriteria tidak mengubah penerima lama.</span></div>' +
    '<div class="kanan">' + (rows.length < 4 ? '<button class="btn sekunder" data-bawaan>' + ikon('bulb') + 'Isi kriteria bawaan</button>' : '') + '<button class="btn utama" data-tambah-k>' + ikon('plus') + 'Tambah kriteria</button></div></div>';
  h += '<div class="grid-kriteria">' + (rows.length ? rows.map(function (k) {
    return '<div class="kartu kartu-kriteria' + (k.aktif ? '' : ' nonaktif') + '"><div class="kk-atas"><span class="kk-pot">' + esc(labelPot(k.tipe, k.nilai)) + '</span>' + (k.aktif ? '' : UI.lencana('Nonaktif', 'abu')) + '</div>' +
      '<h3>' + esc(k.nama) + '</h3><small class="redup">' + esc(k.jenis_nama) + (k.satu_keluarga ? ' · maks. 1 siswa aktif per keluarga' : '') + '</small>' + (k.keterangan ? '<p>' + esc(k.keterangan) + '</p>' : '') +
      '<div class="kk-bawah"><span class="redup kecil">' + k.dipakai + ' penetapan</span><span><button class="btn-ikon" data-ubah-k="' + k.id + '" title="Ubah">' + ikon('edit') + '</button>' + (k.dipakai ? '' : '<button class="btn-ikon bahaya" data-hapus-k="' + k.id + '" title="Hapus">' + ikon('x') + '</button>') + '</span></div></div>';
  }).join('') : '<div class="kartu">' + UI.kosong('Belum ada kriteria', 'Klik "Isi kriteria bawaan" untuk mulai dengan Beasiswa Akademik, Non-Akademik, Yatim/Piatu, dan Saudara Kandung.', 'award') + '</div>') + '</div>';
  ctx.el.innerHTML = h;
  var cari = function (id) { return rows.filter(function (k) { return k.id === id; })[0]; };
  ctx.on('click', '[data-bawaan]', function () { simpanLalu('disp.kriteria.bawaan', {}, 'dispensasi').then(function (r) { UI.toast(r.jumlah + ' kriteria ditambahkan.'); Router.muatUlang(); }, UI.galat); });
  ctx.on('click', '[data-tambah-k]', function () { formKriteriaDisp(null); });
  ctx.on('click', '[data-ubah-k]', function (e, b) { formKriteriaDisp(cari(b.dataset.ubahK)); });
  ctx.on('click', '[data-hapus-k]', function (e, b) {
    var k = cari(b.dataset.hapusK);
    UI.konfirmasi('Hapus kriteria', 'Hapus kriteria <b>' + esc(k.nama) + '</b>?', 'Hapus', true).then(function (ya) { if (ya) simpanLalu('disp.kriteria.hapus', { id: k.id }, 'dispensasi').then(function () { UI.toast('Kriteria dihapus.'); Router.muatUlang(); }, UI.galat); });
  });
}
function formKriteriaDisp(k) {
  var v = k ? { nama: k.nama, jenis: k.jenis, tipe: k.tipe, nilai: k.nilai, satu_keluarga: k.satu_keluarga, keterangan: k.keterangan, aktif: k.aktif } : { tipe: 'persen', jenis: 'akademik', aktif: true };
  return UI.modal({ judul: k ? 'Ubah kriteria' : 'Tambah kriteria', isi: Form.html([
    { k: 'nama', label: 'Nama kriteria', wajib: true, placeholder: 'Mis. Beasiswa Juara Kelas' },
    { k: 'jenis', label: 'Jenis', tipe: 'select', opsi: JENIS_DISP, lebar: 'setengah' },
    { k: 'tipe', label: 'Bentuk potongan', tipe: 'select', opsi: [['persen', 'Persen (%)'], ['nominal', 'Nominal tetap (Rp)']], lebar: 'setengah' },
    { k: 'nilai', label: 'Besar potongan', wajib: true, lebar: 'setengah', placeholder: '100 = bebas penuh', bantuan: 'Persen: 1–100 (100 = bebas penuh). Nominal: rupiah per tagihan/bulan.' },
    { k: 'satu_keluarga', label: 'Maksimal 1 siswa aktif per keluarga (No. KK / orang tua sama)', tipe: 'check', lebar: 'penuh' },
    { k: 'keterangan', label: 'Syarat / keterangan', tipe: 'textarea', baris: 2 },
    { k: 'aktif', label: 'Aktif (bisa dipilih saat penetapan)', tipe: 'check' }
  ], v), saatBuka: function (el) {
    var j = $('[name=jenis]', el), s = $('[name=satu_keluarga]', el);
    j.addEventListener('change', function () { if (j.value === 'saudara') s.checked = true; });
  }, tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: ikon('check') + 'Simpan', kelas: 'utama', aksi: function (el) {
    var x = Form.baca(el); if (k) x.id = k.id;
    return simpanLalu('disp.kriteria.simpan', x, 'dispensasi').then(function () { UI.toast('Kriteria tersimpan.'); Router.muatUlang(); return true; });
  } }] });
}

function halRekapDisp(ctx, d, kepala) {
  var st = ctx.st, maks = d.kriteria.length ? d.kriteria[0].setahun || 1 : 1;
  var h = kepala + '<div class="bilah-alat"><div class="kiri"><select id="f-ta" class="pilih-kecil" title="Tahun ajaran">' + opsiTA(d.ta) + '</select><span class="redup">Nilai dihitung dari tarif TA ' + esc(d.ta) + ' sesuai masa berlaku tiap penerima.</span></div>' +
    '<div class="kanan"><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak rekap</button></div></div>';
  h += '<div class="grid-kpi"><div class="kartu kpi teal"><div class="kpi-ikon">' + ikon('users') + '</div><div><small>Siswa penerima</small><b>' + Fmt.angka(d.penerima) + '</b><span>' + d.baris.length + ' penetapan</span></div></div>' +
    '<div class="kartu kpi hijau"><div class="kpi-ikon">' + ikon('award') + '</div><div><small>Dibebaskan s.d. bulan ini</small><b class="kpi-uang" title="' + Fmt.rp(d.berjalan) + '">' + Fmt.rpRingkas(d.berjalan) + '</b><span>' + Fmt.rp(d.berjalan) + '</span></div></div>' +
    '<div class="kartu kpi ungu"><div class="kpi-ikon">' + ikon('chart') + '</div><div><small>Dibebaskan setahun (TA ' + esc(d.ta) + ')</small><b class="kpi-uang" title="' + Fmt.rp(d.setahun) + '">' + Fmt.rpRingkas(d.setahun) + '</b><span>' + Fmt.rp(d.setahun) + '</span></div></div></div>';
  h += '<div class="grid-keluar"><div class="kartu"><div class="kartu-kepala"><h3>Rincian penerima</h3></div>' + tabel([{ judul: 'Siswa' }, { judul: 'Kriteria' }, { judul: 'Potongan' }, { judul: 'Tagihan' }, { judul: 'S.d. bulan ini', kelas: 'angka' }, { judul: 'Setahun', kelas: 'angka' }],
    d.baris.map(function (x) {
      return '<tr><td><b>' + esc(x.siswa_nama) + '</b><small class="blok redup">' + esc(x.rombel) + '</small></td><td>' + esc(x.kriteria_nama) + '<small class="blok">' + lencanaDisp(x) + '</small></td><td class="nowrap">' + esc(x.label) + '</td>' +
        '<td><small>' + Object.keys(x.rincian).map(function (n) { return esc(n) + ' ' + Fmt.rp(x.rincian[n]); }).join('<br>') + '</small></td><td class="angka">' + Fmt.rp(x.berjalan) + '</td><td class="angka">' + Fmt.rp(x.setahun) + '</td></tr>';
    }), 'Belum ada penerima pada TA ini') + '</div>' +
    '<div class="kartu"><div class="kartu-kepala"><h3>Per kriteria</h3></div>' + (d.kriteria.length ? '<div class="batang-kat">' + d.kriteria.map(function (k) {
      return '<div><div class="bk-atas"><span>' + esc(k.kriteria) + ' <small class="redup">· ' + k.penerima + ' siswa</small></span><b>' + Fmt.rp(k.setahun) + '</b></div><div class="progres-mini"><i style="width:' + Math.max(3, Math.round(k.setahun / maks * 100)) + '%"></i></div><small class="redup">s.d. bulan ini ' + Fmt.rp(k.berjalan) + '</small></div>';
    }).join('') + '</div>' : '<p class="redup">Belum ada.</p>') + '</div></div>';
  ctx.el.innerHTML = h;
  ctx.on('change', '#f-ta', function (e, s) { st.ta = s.value; Router.muatUlang(); });
  ctx.on('click', '[data-excel]', function () {
    Lib.unduhExcel('Rekap Dispensasi ' + String(d.ta).replace('/', '-') + '.xlsx', [
      { nama: 'Per Kriteria', lebar: [34, 10, 18, 18], baris: d.kriteria.map(function (k) { return { Kriteria: k.kriteria, Penerima: k.penerima, 'S.d. Bulan Ini': k.berjalan, Setahun: k.setahun }; }).concat([{ Kriteria: 'TOTAL', Penerima: d.penerima, 'S.d. Bulan Ini': d.berjalan, Setahun: d.setahun }]) },
      { nama: 'Penerima', lebar: [30, 10, 12, 30, 14, 30, 12, 12, 22, 16, 16], baris: d.baris.map(function (x) {
        return { Nama: x.siswa_nama, NIS: x.nis, Rombel: x.rombel, Kriteria: x.kriteria_nama, Potongan: x.label, Tagihan: x.tarif.map(function (t) { return t.nama; }).join(', '), Mulai: x.mulai, Sampai: x.sampai, 'No SK': x.no_sk, 'S.d. Bulan Ini': x.berjalan, Setahun: x.setahun };
      }) }]).catch(UI.galat);
  });
  ctx.on('click', '[data-cetak]', function () {
    Q('config.get', {}).then(function (c) {
      var s = c.sekolah;
      Cetak.buka('Rekap Dispensasi', Cetak.kop(s) + '<h1>REKAPITULASI DISPENSASI &amp; BEASISWA</h1><h2>Tahun Ajaran ' + esc(d.ta) + '</h2>' +
        '<table><thead><tr><th>No</th><th>Kriteria</th><th>Penerima</th><th>Dibebaskan s.d. bulan ini</th><th>Dibebaskan setahun</th></tr></thead><tbody>' +
        d.kriteria.map(function (k, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(k.kriteria) + '</td><td class="tengah">' + k.penerima + '</td><td class="kanan">' + Fmt.rp(k.berjalan) + '</td><td class="kanan">' + Fmt.rp(k.setahun) + '</td></tr>'; }).join('') +
        '<tr><th colspan="2" class="kanan">TOTAL</th><th>' + d.penerima + '</th><th class="kanan">' + Fmt.rp(d.berjalan) + '</th><th class="kanan">' + Fmt.rp(d.setahun) + '</th></tr></tbody></table>' +
        '<table><thead><tr><th>No</th><th>Nama siswa</th><th>Kelas</th><th>Kriteria</th><th>Potongan</th><th>Tagihan</th><th>Masa berlaku</th><th>No. SK</th><th>Setahun</th></tr></thead><tbody>' +
        (d.baris.length ? d.baris.map(function (x, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(x.siswa_nama) + '</td><td>' + esc(x.rombel) + '</td><td>' + esc(x.kriteria_nama) + '</td><td>' + esc(x.label) + '</td><td>' + esc(x.tarif.map(function (t) { return t.nama; }).join(', ')) + '</td><td>' + esc(Fmt.tglPendek(x.mulai)) + ' – ' + (x.sampai ? esc(Fmt.tglPendek(x.sampai)) : 'seterusnya') + '</td><td>' + esc(x.no_sk) + '</td><td class="kanan">' + Fmt.rp(x.setahun) + '</td></tr>'; }).join('') : '<tr><td colspan="9" class="tengah">Tidak ada penerima</td></tr>') +
        '</tbody></table>' + Cetak.ttd(s, ttdBendahara(s)), { mendatar: true });
    }, UI.galat);
  });
}
