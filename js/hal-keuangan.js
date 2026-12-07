/* ==========================================================================
   AKSARA — Halaman Tahap 3 (Keuangan): Loket SPP, Jurnal Kas, Tunggakan & WA,
   Tarif Biaya. Satu loket untuk SPP bulanan dan biaya sekali bayar, kuitansi
   bernomor, jurnal harian, tunggakan, dan pengingat WhatsApp lewat antrean.
   ========================================================================== */
aksiBaca('tarif.list spp.siswa trx.list tunggakan.list notif.pengaturan notif.antrean struk.get struk.riwayat');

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
      var semua = h[0], d = h[3], rb = petaRombel();
      if (d && d.siswa.id !== st.siswa_id) d = null;
      var kiri = '<div class="kartu"><div class="loket-cari"><label class="cari">' + ikon('search') + '<input id="cari-siswa" placeholder="Ketik nama, NIS, atau NISN siswa…" autocomplete="off" value="' + esc(st.cari || '') + '"></label>' +
        '<select id="f-ta" class="pilih-kecil" title="Tahun ajaran">' + opsiTA(st.ta || Sesi.boot.ta.aktif) + '</select>' +
        (adminKah() ? '<button class="btn sekunder" data-atur-struk title="Atur model struk & printer">' + ikon('print') + 'Atur struk</button>' : '') + '</div><div id="hasil-cari" class="hasil-cari"></div>';
      if (!d) kiri += UI.kosong('Pilih siswa', 'Cari siswa di atas untuk melihat tagihan dan menerima pembayaran.', 'cash') + '</div>';
      else {
        var s = d.siswa;
        kiri += '<div class="kartu-siswa"><div class="avatar">' + esc(s.nama.charAt(0)) + '</div><div><b>' + esc(s.nama) + '</b><small class="blok">' + esc(s.rombel) + ' · NIS ' + esc(s.nis || '-') + ' · NISN ' + esc(s.nisn || '-') + '</small><small class="blok">' + (s.hp_ortu ? ikon('bell') + ' WA ortu ' + esc(s.hp_ortu) : '<span class="teks-merah">Nomor WA orang tua belum diisi</span>') + '</small></div></div>';
        if (!d.tarif.length) kiri += UI.kosong('Belum ada tarif untuk TA ' + d.ta, 'Atur di menu Tarif Biaya.', 'tag');
        d.tarif.forEach(function (t) {
          kiri += '<div class="blok-tarif"><div class="blok-tarif-kepala"><b>' + esc(t.nama) + '</b><span class="redup">' + Fmt.rp(t.nominal) + (t.bulanan ? ' / bulan' : '') + (t.jatuh_tempo ? ' · jatuh tempo ' + esc(Fmt.tglPendek(t.jatuh_tempo)) : '') + '</span></div>';
          if (t.bulanan) kiri += '<div class="grid-bulan">' + t.bulan.map(function (b) {
            var k = t.id + '|' + b.bulan, kelas = b.sisa === 0 ? 'lunas' : b.dibayar > 0 ? 'kurang' : 'belum';
            return '<button class="chip-bulan ' + kelas + (st.keranjang[k] ? ' dipilih' : '') + '" data-tagih="' + k + '"' + (b.sisa === 0 ? ' disabled' : '') + ' title="' + esc(namaBulanTA(d.ta, b.bulan) + ': ' + (b.sisa === 0 ? 'lunas' : 'sisa ' + Fmt.rp(b.sisa))) + '"><span>' + BULAN[b.bulan - 1].slice(0, 3) + '</span><small>' + (b.sisa === 0 ? 'Lunas' : b.dibayar ? 'Kurang' : 'Belum') + '</small></button>';
          }).join('') + '</div>';
          else {
            var k1 = t.id + '|';
            kiri += '<div class="baris-sekali"><span>' + (t.sisa === 0 ? UI.lencana('Lunas', 'hijau') : t.dibayar ? UI.lencana('Kurang ' + Fmt.rp(t.sisa), 'kuning') : UI.lencana('Belum bayar', 'merah')) + '</span>' +
              (t.sisa ? '<button class="btn sekunder kecil' + (st.keranjang[k1] ? ' dipilih' : '') + '" data-tagih="' + k1 + '">' + ikon(st.keranjang[k1] ? 'check' : 'plus') + (st.keranjang[k1] ? 'Dipilih' : 'Tambah') + '</button>' : '') + '</div>';
          }
          kiri += '</div>';
        });
        kiri += '<div class="legenda status"><span><i class="s-hijau"></i>Lunas</span><span><i class="s-kuning"></i>Kurang</span><span><i class="s-abu"></i>Belum</span><span><i class="s-biru"></i>Dipilih</span></div></div>';
        kiri += '<div class="kartu"><div class="kartu-kepala"><h3>Riwayat pembayaran</h3></div>' + (d.riwayat.length ? tabel([{ judul: 'Tanggal' }, { judul: 'No. kuitansi' }, { judul: 'Rincian' }, { judul: 'Total', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          d.riwayat.map(function (x) { return '<tr class="' + (x.batal ? 'batal' : '') + '"><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td class="nowrap">' + esc(x.no_kuitansi) + (x.batal ? ' ' + UI.lencana('Batal', 'merah') : '') + '</td><td><small>' + esc(x.items.map(function (i) { return i.label; }).join(', ')) + '</small></td><td class="angka">' + Fmt.rp(x.total) + '</td><td class="aksi"><button class="btn-ikon" data-kw="' + x.id + '" title="Lihat / cetak kuitansi">' + ikon('print') + '</button>' + (x.batal ? '' : '<button class="btn-ikon bahaya" data-batal="' + x.id + '" title="Batalkan">' + ikon('x') + '</button>') + '</td></tr>'; })) : '<p class="redup">Belum ada pembayaran.</p>') + '</div>';
      }
      ctx.el.innerHTML = '<div class="grid-dua"><div>' + kiri + '</div><div class="kolom-samping lekat-atas"><div class="kartu" id="keranjang"></div></div></div>';

      /* ---- pencarian instan (data siswa sudah di memori) ---- */
      var kotak = $('#hasil-cari', ctx.el), cariEl = $('#cari-siswa', ctx.el);
      var tampilCari = function () {
        var q = cariEl.value.trim().toLowerCase(); st.cari = cariEl.value;
        if (q.length < 2) { kotak.innerHTML = ''; return; }
        var hasil = semua.filter(function (s) { return (s.nama + ' ' + s.nis + ' ' + s.nisn).toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
        kotak.innerHTML = hasil.length ? hasil.map(function (s) { return '<button class="item-cari" data-pilih="' + s.id + '"><b>' + esc(s.nama) + '</b><small>' + esc((rb[s.rombel_id] || {}).nama || '-') + ' · NIS ' + esc(s.nis || '-') + '</small></button>'; }).join('') : '<p class="redup kecil">Tidak ditemukan.</p>';
      };
      cariEl.addEventListener('input', tampilCari);
      cariEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = $('[data-pilih]', kotak); if (b) b.click(); } });
      var siapPilih = function (b) { var id = b.dataset.pilih; Data.prefetch([['spp.siswa', { siswa_id: id, ta: st.ta || Sesi.boot.ta.aktif }]], true); };
      kotak.addEventListener('mouseover', function (e) { var b = e.target.closest('[data-pilih]'); if (b) siapPilih(b); });
      if (st.cari && !d) tampilCari();
      if (!d) setTimeout(function () { cariEl.focus(); }, 0);

      /* ---- keranjang ---- */
      var renderKeranjang = function () {
        var el = $('#keranjang', ctx.el), items = Object.keys(st.keranjang).map(function (k) { return st.keranjang[k]; });
        if (!d) { el.innerHTML = '<h3>Keranjang</h3><p class="redup">Belum ada siswa dipilih.</p>'; return; }
        var total = items.reduce(function (a, i) { return a + angkaDari(i.nominal); }, 0);
        el.innerHTML = '<div class="kartu-kepala"><h3>Keranjang · ' + esc(d.siswa.nama.split(' ')[0]) + '</h3>' + (items.length ? '<button class="tautan" data-kosongkan>Kosongkan</button>' : '') + '</div>' +
          (items.length ? '<div class="daftar-keranjang">' + items.map(function (i) {
            return '<div class="item-keranjang"><div><b>' + esc(i.label) + '</b><small class="blok redup">Sisa tagihan ' + Fmt.rp(i.sisa) + '</small></div><input class="nominal" inputmode="numeric" data-nom="' + i.k + '" value="' + Fmt.angka(i.nominal) + '"><button class="btn-ikon" data-buang="' + i.k + '" aria-label="Buang">' + ikon('x') + '</button></div>';
          }).join('') + '</div>' : '<p class="redup">Klik bulan atau tagihan di kiri untuk menambahkan.</p>') +
          '<div class="total-keranjang"><span>Total</span><b id="total-krj">' + Fmt.rp(total) + '</b></div>' +
          '<div class="form-grid"><label class="fld setengah"><span>Metode</span><select id="metode">' + METODE.map(function (x) { return '<option' + (x === (st.metode || 'Tunai') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
          '<label class="fld setengah" id="fld-terima"' + ((st.metode || 'Tunai') !== 'Tunai' ? ' hidden' : '') + '><span>Uang diterima</span><input id="diterima" inputmode="numeric" value="' + (st.diterima ? Fmt.angka(st.diterima) : '') + '" placeholder="' + Fmt.angka(total) + '"></label>' +
          '<label class="fld penuh"><span>Catatan (opsional)</span><input id="catatan" value="' + esc(st.catatan || '') + '"></label></div>' +
          '<div class="kembalian" id="kembalian"></div>' +
          '<button class="btn utama penuh besar" data-bayar' + (items.length ? '' : ' disabled') + '>' + ikon('check') + 'Terima pembayaran</button>';
        hitungKembali();
      };
      var hitungKembali = function () {
        var items = Object.keys(st.keranjang).map(function (k) { return st.keranjang[k]; }), total = items.reduce(function (a, i) { return a + angkaDari(i.nominal); }, 0);
        var t = $('#total-krj', ctx.el); if (t) t.textContent = Fmt.rp(total);
        var k = $('#kembalian', ctx.el); if (!k) return;
        var tunai = (st.metode || 'Tunai') === 'Tunai', dit = angkaDari(st.diterima) || total;
        k.innerHTML = tunai && items.length ? (dit >= total ? 'Kembalian <b>' + Fmt.rp(dit - total) + '</b>' : '<span class="teks-merah">Kurang ' + Fmt.rp(total - dit) + '</span>') : '';
      };
      renderKeranjang();

      var cariTagih = function (k) {
        var p = k.split('|'), t = d.tarif.filter(function (x) { return x.id === p[0]; })[0]; if (!t) return null;
        if (t.bulanan) { var b = t.bulan.filter(function (x) { return String(x.bulan) === p[1]; })[0]; return { k: k, tarif_id: t.id, bulan: b.bulan, label: t.nama + ' ' + namaBulanTA(d.ta, b.bulan), sisa: b.sisa, nominal: b.sisa }; }
        return { k: k, tarif_id: t.id, bulan: '', label: t.nama, sisa: t.sisa, nominal: t.sisa };
      };
      ctx.on('click', '[data-pilih]', function (e, b) { st.siswa_id = b.dataset.pilih; st.keranjang = {}; st.diterima = ''; st.catatan = ''; st.cari = ''; Router.muatUlang(); });
      ctx.on('change', '#f-ta', function (e, s) { st.ta = s.value; st.keranjang = {}; Router.muatUlang(); });
      ctx.on('click', '[data-tagih]', function (e, b) {
        var k = b.dataset.tagih;
        if (st.keranjang[k]) delete st.keranjang[k];
        else { var it = cariTagih(k); if (it) st.keranjang[k] = it; }
        var dipilih = !!st.keranjang[k]; b.classList.toggle('dipilih', dipilih);
        if (b.classList.contains('kecil')) b.innerHTML = ikon(dipilih ? 'check' : 'plus') + (dipilih ? 'Dipilih' : 'Tambah');
        renderKeranjang();
      });
      ctx.on('click', '[data-buang]', function (e, b) { delete st.keranjang[b.dataset.buang]; var c = $('[data-tagih="' + b.dataset.buang + '"]', ctx.el); if (c) { c.classList.remove('dipilih'); if (c.classList.contains('kecil')) c.innerHTML = ikon('plus') + 'Tambah'; } renderKeranjang(); });
      ctx.on('click', '[data-kosongkan]', function () { st.keranjang = {}; $$('.dipilih', ctx.el).forEach(function (c) { c.classList.remove('dipilih'); }); renderKeranjang(); });
      ctx.on('input', '[data-nom]', function (e, i) { var it = st.keranjang[i.dataset.nom]; it.nominal = angkaDari(i.value); hitungKembali(); });
      ctx.on('change', '[data-nom]', function (e, i) { var it = st.keranjang[i.dataset.nom]; if (it.nominal > it.sisa) it.nominal = it.sisa; i.value = Fmt.angka(it.nominal); hitungKembali(); });
      ctx.on('change', '#metode', function (e, s) { st.metode = s.value; $('#fld-terima', ctx.el).hidden = s.value !== 'Tunai'; hitungKembali(); });
      ctx.on('input', '#diterima', function (e, i) { st.diterima = angkaDari(i.value); hitungKembali(); });
      ctx.on('input', '#catatan', function (e, i) { st.catatan = i.value; });
      ctx.on('click', '[data-bayar]', function (e, b) {
        var items = Object.keys(st.keranjang).map(function (k) { var i = st.keranjang[k]; return { tarif_id: i.tarif_id, bulan: i.bulan, nominal: angkaDari(i.nominal) }; });
        var total = items.reduce(function (a, i) { return a + i.nominal; }, 0), metode = st.metode || 'Tunai';
        b.disabled = true; b.classList.add('memuat');
        simpanLalu('spp.bayar', { siswa_id: d.siswa.id, ta: d.ta, items: items, metode: metode, diterima: metode === 'Tunai' ? (angkaDari(st.diterima) || total) : total, catatan: st.catatan || '' }, 'loket', [['dash.data', {}]])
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
      var q = (st.q || '').toLowerCase(), baris = d.baris.filter(function (x) { return !q || (x.nama + ' ' + x.no_kuitansi + ' ' + x.rombel).toLowerCase().indexOf(q) >= 0; });
      var metodeK = METODE.map(function (mt) { return '<div class="kartu kpi abu"><div class="kpi-ikon">' + ikon(mt === 'Tunai' ? 'cash' : 'card') + '</div><div><small>' + mt + '</small><b>' + Fmt.rp(d.perMetode[mt] || 0) + '</b></div></div>'; }).join('');
      ctx.el.innerHTML = '<div class="bilah-alat"><div class="kiri"><label class="fld-inline">Dari <input type="date" id="f-dari" value="' + esc(d.dari) + '"></label><label class="fld-inline">s.d. <input type="date" id="f-sampai" value="' + esc(d.sampai) + '"></label>' +
        '<div class="tab-pil"><button data-cepat="hari">Hari ini</button><button data-cepat="bulan">Bulan ini</button><button data-cepat="ta">TA aktif</button></div>' +
        '<label class="cari">' + ikon('search') + '<input id="q" placeholder="Cari nama / no. kuitansi" value="' + esc(st.q || '') + '"></label></div>' +
        '<div class="kanan"><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak jurnal</button></div></div>' +
        '<div class="grid-kpi"><div class="kartu kpi hijau"><div class="kpi-ikon">' + ikon('cash') + '</div><div><small>Total penerimaan</small><b>' + Fmt.rp(d.total) + '</b><span>' + d.jumlah + ' transaksi' + (d.batal ? ' · ' + d.batal + ' batal' : '') + '</span></div></div>' + metodeK + '</div>' +
        '<div class="grid-dua"><div class="kartu">' + tabel([{ judul: 'Tanggal' }, { judul: 'No. kuitansi' }, { judul: 'Siswa' }, { judul: 'Rincian' }, { judul: 'Metode' }, { judul: 'Total', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          baris.map(function (x) { return '<tr class="' + (x.batal ? 'batal' : '') + '"><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td class="nowrap">' + esc(x.no_kuitansi) + (x.batal ? ' ' + UI.lencana('Batal', 'merah') : '') + '</td><td><b>' + esc(x.nama) + '</b><small class="blok">' + esc(x.rombel || '') + '</small></td><td><small>' + esc(x.items.map(function (i) { return i.label; }).join(', ')) + '</small></td><td>' + esc(x.metode) + '</td><td class="angka">' + Fmt.rp(x.total) + '</td><td class="aksi"><button class="btn-ikon" data-kw="' + x.id + '" title="Kuitansi">' + ikon('print') + '</button>' + (x.batal ? '' : '<button class="btn-ikon bahaya" data-batal="' + x.id + '" title="Batalkan">' + ikon('x') + '</button>') + '</td></tr>'; }),
          'Tidak ada transaksi pada rentang ini') + '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Per jenis biaya</h3></div>' + (Object.keys(d.perTarif).length ? '<table class="tabel"><tbody>' + Object.keys(d.perTarif).sort().map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="angka">' + Fmt.rp(d.perTarif[k]) + '</td></tr>'; }).join('') + '<tr><th>Total</th><th class="angka">' + Fmt.rp(d.total) + '</th></tr></tbody></table>' : '<p class="redup">Belum ada.</p>') + '</div></div>';
      var ganti = function () { st.dari = $('#f-dari', ctx.el).value; st.sampai = $('#f-sampai', ctx.el).value; Router.muatUlang(); };
      ctx.on('change', '#f-dari', ganti); ctx.on('change', '#f-sampai', ganti);
      ctx.on('click', '[data-cepat]', function (e, b) {
        var c = b.dataset.cepat, ta = Sesi.boot.ta.aktif.split('/');
        if (c === 'hari') st.dari = st.sampai = hariIniISO(); else if (c === 'bulan') { st.dari = awalBulan(); st.sampai = hariIniISO(); } else { st.dari = ta[0] + '-07-01'; st.sampai = ta[1] + '-06-30'; }
        Router.muatUlang();
      });
      ctx.on('input', '#q', debounce(function (e, i) { st.q = $('#q', ctx.el).value; Router.muatUlang(); }, 250));
      var cari = function (id) { return d.baris.filter(function (x) { return x.id === id; })[0]; };
      ctx.on('click', '[data-kw]', function (e, b) { StrukUI.tampil(cari(b.dataset.kw)); });
      ctx.on('click', '[data-batal]', function (e, b) { formBatalTrx(cari(b.dataset.batal), 'jurnal'); });
      ctx.on('click', '[data-excel]', function () {
        Lib.unduhExcel('Jurnal Kas ' + d.dari + ' sd ' + d.sampai + '.xlsx', [{ nama: 'Jurnal', lebar: [12, 20, 30, 10, 50, 10, 14, 10], baris: d.baris.map(function (x) {
          return { Tanggal: x.tanggal, 'No Kuitansi': x.no_kuitansi, Nama: x.nama, Kelas: x.rombel, Rincian: x.items.map(function (i) { return i.label; }).join(', '), Metode: x.metode, Total: x.total, Status: x.batal ? 'Batal' : 'Sah' };
        }) }, { nama: 'Per Jenis', baris: Object.keys(d.perTarif).map(function (k) { return { Jenis: k, Jumlah: d.perTarif[k] }; }) }]).catch(UI.galat);
      });
      ctx.on('click', '[data-cetak]', function () {
        Q('config.get', {}).then(function (c) {
          var s = c.sekolah, sah = d.baris.filter(function (x) { return !x.batal; });
          Cetak.buka('Jurnal Kas', Cetak.kop(s) + '<h1>JURNAL PENERIMAAN KAS</h1><h2>' + esc(Fmt.tgl(d.dari)) + ' s.d. ' + esc(Fmt.tgl(d.sampai)) + '</h2>' +
            '<table><thead><tr><th>No</th><th>Tanggal</th><th>No. Kuitansi</th><th>Nama</th><th>Kelas</th><th>Rincian</th><th>Metode</th><th>Jumlah</th></tr></thead><tbody>' +
            sah.map(function (x, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td>' + esc(x.no_kuitansi) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.rombel || '') + '</td><td>' + esc(x.items.map(function (i) { return i.label; }).join(', ')) + '</td><td>' + esc(x.metode) + '</td><td class="kanan">' + Fmt.rp(x.total) + '</td></tr>'; }).join('') +
            '<tr><th colspan="7" class="kanan">TOTAL</th><th class="kanan">' + Fmt.rp(d.total) + '</th></tr></tbody></table>' +
            Cetak.ttd(s, '<div class="ttd-blok"><div>&nbsp;</div><div>Bendahara,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.bendahara_nama || '') + '</div><div>NIP. ' + esc(s.bendahara_nip || '-') + '</div></div>'), { mendatar: true });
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
