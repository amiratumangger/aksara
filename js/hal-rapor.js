/* ==========================================================================
   AKSARA — Modul Rapor (PRD Raporin), memakai siswa, rombel & akun AKSARA.
   Halaman: Dasbor Rapor, Input Nilai (SLM dinamis + tempel dari Excel),
   Leger Nilai, Rapor & Kehadiran (cetak per siswa/kelas), Pengaturan Rapor.
   Rumus ada di logika-rapor.js (sama dengan server); halaman ini hanya
   menghitung ulang di layar agar NA langsung terlihat saat mengetik.
   ========================================================================== */
aksiBaca('rapor.config rapor.pengampu.list rapor.nilai.get rapor.leger rapor.cetak rapor.dasbor');

var Rapor = {
  /* salinan rumus untuk tampilan langsung (server tetap menghitung ulang saat simpan) */
  angka: function (v) { var s = String(v == null ? '' : v).trim().replace(',', '.'); if (s === '') return null; if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN; var x = Number(s); return x < 0 || x > 100 ? NaN : x; },
  rata: function (p) { var j = 0, b = 0; p.forEach(function (x) { if (x[0] !== null && !isNaN(x[0]) && x[1] > 0) { j += x[0] * x[1]; b += x[1]; } }); return b ? Math.round(j / b * 100) / 100 : null; },
  baris: function (slm, asts, asas, c) {
    var nilaiSlm = slm.map(function (x) { return Rapor.rata([[x.s, c.bobot_s], [x.tgs, c.bobot_tgs]]); });
    var isi = nilaiSlm.filter(function (x) { return x !== null; }), ns = isi.length ? Math.round(isi.reduce(function (a, b) { return a + b; }, 0) / isi.length * 100) / 100 : null;
    var na = Rapor.rata([[ns, c.bobot_ns], [asts, c.bobot_asts], [asas, c.bobot_asas]]);
    return { slm: nilaiSlm, ns: ns, na: na, predikat: Rapor.predikat(na, c) };
  },
  predikat: function (na, c) { if (na === null || na === undefined || na === '') return ''; na = Number(na); return na >= c.batas_sm ? c.label_sm : na >= c.batas_m ? c.label_m : na >= c.batas_cm ? c.label_cm : c.label_pb; },
  warnaPredikat: function (na, c) { if (na === null || na === '' || na === undefined) return ''; na = Number(na); return na >= c.batas_sm ? 'hijau' : na >= c.batas_m ? 'biru' : na >= c.batas_cm ? 'kuning' : 'merah'; },
  fmt: function (v) { return v === null || v === undefined || v === '' ? '' : String(Math.round(Number(v) * 100) / 100).replace('.', ','); },
  status: { belum: ['Belum', 'abu'], diisi: ['Sedang diisi', 'kuning'], lengkap: ['Lengkap', 'hijau'], final: ['Final', 'ungu'] },
  lencana: function (st) { var s = Rapor.status[st] || Rapor.status.belum; return UI.lencana(s[0], s[1]); },
  pilihTaSem: function (st, cfg) {
    var ta = st.ta || Sesi.boot.ta.aktif, sem = st.semester || cfg.semester;
    return '<select id="f-ta" class="pilih-kecil" title="Tahun ajaran">' + Sesi.boot.ta.daftar.map(function (t) { return '<option' + (t === ta ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
      '<div class="tab-pil">' + ['1', '2'].map(function (s) { return '<button data-sem="' + s + '" class="' + (s === String(sem) ? 'aktif' : '') + '">Semester ' + s + '</button>'; }).join('') + '</div>';
  },
  pasangTaSem: function (ctx) {
    ctx.on('change', '#f-ta', function (e, s) { ctx.st.ta = s.value; delete ctx.st.p; Router.muatUlang(); });
    ctx.on('click', '[data-sem]', function (e, b) { ctx.st.semester = b.dataset.sem; delete ctx.st.p; Router.muatUlang(); });
  },
  q: function (st, ekstra) { var o = {}; if (st.ta) o.ta = st.ta; if (st.semester) o.semester = st.semester; return Object.assign(o, ekstra || {}); },
  waliKah: function () { return Sesi.boot.me.peran === 'walikelas'; },
  pengelola: function () { return ['admin', 'operator'].indexOf(Sesi.boot.me.peran) >= 0; }
};

/* ========================================================================
   DASBOR RAPOR
   ======================================================================== */
Router.daftar('rapor-dasbor', {
  judul: 'Dasbor Rapor', kerangka: 'dasbor',
  muat: function (st) { return [['rapor.dasbor', Rapor.q(st)]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('rapor.dasbor', Rapor.q(st)).then(function (d) {
      if (ctx.basi()) return;
      var k = d.kpi, c = d.cfg;
      var h = '<div class="kepala-hal"><div><h1>Dasbor Rapor</h1><p>Semester ' + d.semester + ' · Tahun ajaran ' + esc(d.ta) + '</p></div><div class="kanan">' + Rapor.pilihTaSem(st, c) +
        '<a class="btn utama" href="#/rapor-nilai">' + ikon('edit') + 'Input nilai</a></div></div>';
      h += '<div class="grid-kpi">' +
        '<div class="kartu kpi pahlawan"><div class="kpi-ikon">' + ikon('users') + '</div><div><small>Total siswa</small><b>' + Fmt.angka(k.siswa) + '</b><span>' + Fmt.angka(k.mapel) + ' mapel-kelas dinilai</span></div></div>' +
        '<div class="kartu kpi hijau"><div class="kpi-ikon">' + ikon('check') + '</div><div><small>Mapel lengkap</small><b>' + Fmt.angka(k.lengkap) + '</b><span>' + Fmt.angka(k.final) + ' sudah final</span></div></div>' +
        '<div class="kartu kpi oranye"><div class="kpi-ikon">' + ikon('edit') + '</div><div><small>Sedang diisi</small><b>' + Fmt.angka(k.diisi) + '</b><span>sebagian siswa bernilai</span></div></div>' +
        '<div class="kartu kpi merah"><div class="kpi-ikon">' + ikon('clock') + '</div><div><small>Belum diisi</small><b>' + Fmt.angka(k.belum) + '</b><span>belum ada nilai</span></div></div></div>';
      /* grafik batang: rata-rata NA per mapel; mapel belum lengkap diarsir */
      var maks = 100, bar = d.grafik.length ? '<div class="batang-pil">' + d.grafik.map(function (g) {
        var tinggi = g.rata === null ? 3 : Math.max(3, g.rata / maks * 78);
        return '<div class="bp-kol" title="' + esc(g.mapel + ': ' + (g.rata === null ? 'belum ada nilai' : 'rata-rata ' + Rapor.fmt(g.rata)) + ' · ' + g.kelasLengkap + '/' + g.kelas + ' kelas lengkap') + '"><span class="bp-nilai">' + (g.rata === null ? '–' : Math.round(g.rata)) + '</span>' +
          '<div class="bp-batang' + (g.lengkap ? '' : ' arsir') + '" style="height:' + tinggi + '%"></div><span class="bp-label">' + esc(singkatMapel(g.mapel)) + '</span></div>';
      }).join('') + '<div class="bp-kkm" style="bottom:' + Math.round(34 + c.kkm / maks * 0.78 * 204) + 'px"><span>KKM ' + c.kkm + '</span></div></div>' +
        '<div class="legenda"><span><i class="s-hijau"></i>Lengkap</span><span><i class="s-arsir"></i>Belum lengkap</span></div>' : UI.kosong('Belum ada mapel', Rapor.pengelola() ? 'Atur pengampu mapel di <a href="#/rapor-atur">Pengaturan Rapor</a>.' : 'Operator belum menetapkan mapel yang Anda ampu.', 'chart');
      var kiri = '<div class="kartu"><div class="kartu-kepala"><h3>Rata-rata nilai akhir per mapel</h3></div>' + bar + '</div>';
      if (d.pengingat.length) kiri += '<div class="kartu"><div class="kartu-kepala"><h3>' + ikon('bell') + ' Pengingat untuk Anda</h3></div><div class="daftar-pengingat">' + d.pengingat.map(function (p) {
        var persen = p.siswa ? Math.round(p.terisi / p.siswa * 100) : 0;
        return '<div class="item-pengingat"><div class="ip-ikon">' + ikon('book') + '</div><div class="ip-isi"><b>' + esc(p.mapel) + ' · ' + esc(p.rombel) + '</b><small>' + p.terisi + ' dari ' + p.siswa + ' siswa bernilai · ' + Rapor.status[p.st][0] + '</small><div class="progres-mini"><i style="width:' + persen + '%"></i></div></div>' +
          '<a class="btn utama kecil" href="#/rapor-nilai?p=' + p.id + '">' + (p.terisi ? 'Lanjutkan' : 'Mulai input') + '</a></div>';
      }).join('') + '</div></div>';
      if (d.guru.length) kiri += '<div class="kartu"><div class="kartu-kepala"><h3>Progres guru</h3><span class="redup kecil">' + d.guru.length + ' guru</span></div><div class="daftar-guru">' + d.guru.map(function (g) {
        var lb = g.st === 'selesai' ? UI.lencana('Selesai', 'hijau') : g.st === 'diisi' ? UI.lencana('Sedang diisi', 'kuning') : UI.lencana('Belum', 'merah');
        return '<div class="item-guru"><div class="avatar">' + esc((g.nama || '?').charAt(0)) + '</div><div class="ig-isi"><b>' + esc(g.nama) + '</b><small>' + g.selesai + '/' + g.total + ' mapel-kelas lengkap</small><div class="progres-mini"><i style="width:' + g.persen + '%"></i></div></div><div class="ig-kanan">' + lb + '<small>' + g.persen + '%</small></div></div>';
      }).join('') + '</div></div>';
      /* setengah donat: persentase nilai terisi */
      var p = d.persen, busur = Math.PI * 80, isi = busur * p / 100;
      var donat = '<svg class="setengah-donat" viewBox="0 0 200 116" role="img" aria-label="' + p + '% nilai terisi"><path d="M20 100 A80 80 0 0 1 180 100" class="sd-latar"/><path d="M20 100 A80 80 0 0 1 180 100" class="sd-isi" stroke-dasharray="' + isi + ' ' + busur + '"/>' +
        '<text x="100" y="88" text-anchor="middle" class="sd-angka">' + p + '%</text><text x="100" y="108" text-anchor="middle" class="sd-sub">nilai terisi</text></svg>';
      var kanan = '<div class="kartu"><div class="kartu-kepala"><h3>Kelengkapan nilai</h3></div>' + donat + '<p class="redup tengah kecil">' + Fmt.angka(d.terisi) + ' dari ' + Fmt.angka(d.totalSel) + ' nilai siswa-mapel</p></div>';
      kanan += '<div class="kartu hitung-mundur' + (d.sisaHari !== null && d.sisaHari <= 3 ? ' genting' : '') + '"><div class="kartu-kepala"><h3>' + ikon('clock') + ' Batas input nilai</h3></div>' +
        (d.sisaHari === null ? '<p class="redup">Belum ditetapkan.' + (Rapor.pengelola() ? ' Atur di <a href="#/rapor-atur">Pengaturan Rapor</a>.' : '') + '</p>' :
          '<div class="hm-angka">' + (d.sisaHari < 0 ? 'Lewat ' + Math.abs(d.sisaHari) : d.sisaHari) + '<small>' + (d.sisaHari < 0 ? ' hari' : ' hari lagi') + '</small></div><p class="redup kecil">' + esc(Fmt.tgl(c.batas_input)) + '</p>') + '</div>';
      kanan += '<div class="kartu"><div class="kartu-kepala"><h3>Rumus nilai</h3></div><ul class="rumus"><li>SLM = ' + c.bobot_s + '% S + ' + c.bobot_tgs + '% TGS</li><li>NS = rata-rata SLM</li><li>NA = (' + c.bobot_ns + '×NS + ' + c.bobot_asts + '×ASTS + ' + c.bobot_asas + '×ASAS) ÷ ' + (c.bobot_ns + c.bobot_asts + c.bobot_asas) + '</li><li>KKM ' + c.kkm + ' · ' + esc(c.label_sm) + ' ≥ ' + c.batas_sm + '</li></ul><p class="redup kecil">Nilai kosong tidak dihitung sebagai nol.</p></div>';
      ctx.el.innerHTML = h + '<div class="grid-dua"><div>' + kiri + '</div><div class="kolom-samping">' + kanan + '</div></div>';
      Rapor.pasangTaSem(ctx);
    });
  }
});
function singkatMapel(m) {
  var s = { 'Pendidikan Agama dan Budi Pekerti': 'PAI/PAK', 'Pendidikan Pancasila': 'PPKn', 'Bahasa Indonesia': 'B.Indo', 'Bahasa Inggris': 'B.Ing', 'Matematika': 'MTK', 'Pendidikan Jasmani, Olahraga, dan Kesehatan': 'PJOK', 'Seni Budaya': 'Seni', 'Informatika': 'Info', 'Muatan Lokal': 'Mulok', 'Geografi': 'Geo', 'Sosiologi': 'Sosio', 'Ekonomi': 'Eko', 'Sejarah': 'Sej', 'Biologi': 'Bio', 'Kimia': 'Kim', 'Fisika': 'Fis' }[m];
  return s || (m.length > 8 ? m.split(/\s+/).map(function (w) { return w.charAt(0); }).join('').toUpperCase() : m);
}

/* ========================================================================
   INPUT NILAI
   ======================================================================== */
Router.daftar('rapor-nilai', {
  judul: 'Input Nilai', kerangka: 'tabel',
  muat: function (st) { return st.p ? [['rapor.nilai.get', { id: st.p }]] : [['rapor.pengampu.list', Rapor.q(st, Rapor.waliKah() ? { semua: true } : {})]]; },
  render: function (ctx) {
    var st = ctx.st;
    if (ctx.q.p) { st.p = ctx.q.p; history.replaceState(null, '', '#/rapor-nilai'); }
    if (st.p) return gridNilai(ctx);
    return Q('rapor.pengampu.list', Rapor.q(st, Rapor.waliKah() ? { semua: true } : {})).then(function (d) {
      if (ctx.basi()) return;
      var per = {};
      d.pengampu.forEach(function (p) { (per[p.rombel] = per[p.rombel] || []).push(p); });
      var q = (st.cari || '').toLowerCase();
      var h = '<div class="bilah-alat"><div class="kiri">' + Rapor.pilihTaSem(st, d.cfg) + '<div class="cari">' + ikon('search') + '<input id="cari-mapel" placeholder="Cari mapel atau kelas" value="' + esc(st.cari || '') + '"></div></div></div>';
      if (!d.pengampu.length) h += UI.kosong('Belum ada mapel untuk Anda', Rapor.pengelola() ? 'Buat daftar mapel tiap kelas di <a href="#/rapor-atur">Pengaturan Rapor</a> (tombol "Buat dari mapel rombel").' : 'Minta operator menetapkan Anda sebagai pengampu mapel di Pengaturan Rapor.', 'book');
      Object.keys(per).forEach(function (rb) {
        h += '<div class="grup-mapel" data-grup><h3 class="judul-grup">' + esc(rb) + '</h3><div class="grid-kartu-mapel">' + per[rb].map(function (p) {
          var persen = p.siswa ? Math.round(p.terisi / p.siswa * 100) : 0;
          return '<a class="kartu kartu-mapel" href="#/rapor-nilai?p=' + p.id + '" data-cari="' + esc((p.mapel + ' ' + p.rombel + ' ' + p.guru).toLowerCase()) + '"' + (q && (p.mapel + ' ' + p.rombel + ' ' + p.guru).toLowerCase().indexOf(q) < 0 ? ' hidden' : '') + '>' +
            '<div class="km-atas"><b>' + esc(p.mapel) + '</b>' + Rapor.lencana(p.st) + '</div><small class="redup">' + esc(p.guru || 'Guru belum ditentukan') + ' · ' + p.jumlah_slm + ' SLM</small>' +
            '<div class="progres-mini"><i style="width:' + persen + '%"></i></div><div class="km-bawah"><span>' + p.terisi + '/' + p.siswa + ' siswa</span><span>' + (p.rata !== null ? 'Rata ' + Rapor.fmt(p.rata) : '') + '</span></div></a>';
        }).join('') + '</div></div>';
      });
      ctx.el.innerHTML = h;
      Rapor.pasangTaSem(ctx);
      ctx.on('input', '#cari-mapel', function (e, i) {
        st.cari = i.value; var qq = i.value.toLowerCase();
        $$('[data-cari]', ctx.el).forEach(function (a) { a.hidden = qq && a.dataset.cari.indexOf(qq) < 0; });
        $$('[data-grup]', ctx.el).forEach(function (g) { g.hidden = !$$('[data-cari]:not([hidden])', g).length; });
      });
      ctx.on('mouseover', 'a[href*="rapor-nilai?p="]', function (e, a) { if (!a.__pf) { a.__pf = 1; Data.prefetch([['rapor.nilai.get', { id: a.getAttribute('href').split('p=')[1] }]], true); } });
    });
  }
});

function gridNilai(ctx) {
  var st = ctx.st;
  return Q('rapor.nilai.get', { id: st.p }).then(function (d) {
    if (ctx.basi()) return;
    var pg = d.pengampu, c = d.cfg, n = pg.jumlah_slm, ubah = d.bisaUbah, draf = st.draf && st.draf.id === pg.id ? st.draf.baris : null;
    var data = d.siswa.map(function (s, i) {
      var b = draf && draf[s.id];
      return { id: s.id, nama: s.nama, nis: s.nis, slm: Array.from({ length: n }, function (_, j) { var x = b ? b.slm[j] : (s.slm[j] || {}); return { s: x && x.s !== undefined ? String(x.s) : '', tgs: x && x.tgs !== undefined ? String(x.tgs) : '' }; }),
        asts: b ? b.asts : String(s.asts === undefined ? '' : s.asts), asas: b ? b.asas : String(s.asas === undefined ? '' : s.asas) };
    });
    var sel = function (v, i, kol) { return '<td class="sel-nilai"><input inputmode="decimal" data-r="' + i + '" data-k="' + kol + '" value="' + esc(String(v).replace('.', ',')) + '"' + (ubah ? '' : ' readonly') + ' aria-label="' + kol + '"></td>'; };
    var kepala1 = '<tr><th rowspan="2" class="lekat-kiri no">No</th><th rowspan="2" class="lekat-kiri nama">Nama siswa</th>';
    var kepala2 = '<tr>';
    for (var j = 0; j < n; j++) { kepala1 += '<th colspan="2" class="grup-slm">SLM ' + (j + 1) + '</th>'; kepala2 += '<th class="sub" title="Sumatif lingkup materi">S</th><th class="sub" title="Tugas">TGS</th>'; }
    kepala1 += '<th rowspan="2" class="hasil">NS</th><th rowspan="2">ASTS</th><th rowspan="2">ASAS</th><th rowspan="2" class="hasil">NA</th><th rowspan="2">Predikat</th></tr>'; kepala2 += '</tr>';
    var isiTabel = data.map(function (s, i) {
      var r = '<tr data-r="' + i + '"><td class="lekat-kiri no redup">' + (i + 1) + '</td><td class="lekat-kiri nama"><b>' + esc(s.nama) + '</b><small class="blok redup">' + esc(s.nis || '') + '</small></td>';
      s.slm.forEach(function (x, j) { r += sel(x.s, i, 's' + j) + sel(x.tgs, i, 't' + j); });
      return r + '<td class="hasil" data-ns="' + i + '"></td>' + sel(s.asts, i, 'asts') + sel(s.asas, i, 'asas') + '<td class="hasil na" data-na="' + i + '"></td><td data-pred="' + i + '"></td></tr>';
    }).join('');
    var h = '<div class="kepala-hal"><div><a class="tautan" data-kembali>' + ikon('chevron', 'balik') + ' Semua mapel</a><h1>' + esc(pg.mapel) + ' · ' + esc(pg.rombel) + '</h1><p>' + esc(pg.guru || 'Guru belum ditentukan') + ' · Semester ' + pg.semester + ' · TA ' + esc(pg.ta) + ' · ' + Rapor.lencana(pg.st) + '</p></div><div class="kanan">' +
      (ubah ? '<label class="pilih-slm">Jumlah SLM <select id="jml-slm">' + Array.from({ length: 30 }, function (_, i) { return '<option' + (i + 1 === n ? ' selected' : '') + '>' + (i + 1) + '</option>'; }).join('') + '</select></label>' : '') +
      '<button class="btn sekunder" data-ekspor>' + ikon('download') + 'Excel</button>' +
      (ubah ? '<button class="btn sekunder" data-final>' + ikon('lock') + 'Finalisasi</button><button class="btn utama" data-simpan>' + ikon('check') + 'Simpan</button>' : '') +
      (pg.final && d.bisaBuka ? '<button class="btn sekunder" data-buka-kunci>' + ikon('unlock') + 'Buka kunci</button>' : '') + '</div></div>';
    if (pg.final) h += '<div class="kartu catatan">' + ikon('lock') + '<div><b>Nilai sudah final.</b> ' + esc(pg.final_oleh) + '. ' + (d.bisaBuka ? 'Buka kunci bila perlu perbaikan.' : 'Hubungi operator bila perlu perbaikan.') + '</div></div>';
    else if (!ubah) h += '<div class="kartu catatan">' + ikon('eye') + '<div>Anda melihat nilai ini sebagai wali kelas (hanya baca).</div></div>';
    else h += '<div class="kartu catatan info-tempel">' + ikon('bulb') + '<div>Ketik nilai 0–100 (koma atau titik). <b>Tempel dari Excel:</b> salin blok sel di Excel, klik kotak awal di sini, lalu Ctrl+V. Enter pindah ke bawah. Kosong tidak dihitung nol.</div></div>';
    h += '<div class="kartu tanpa-pad"><div class="tabel-wrap grid-rapor-wrap"><table class="tabel grid-rapor"><thead>' + kepala1 + kepala2 + '</thead><tbody>' + isiTabel + '</tbody></table></div>' +
      '<div class="kaki-grid"><span id="ringkas-grid"></span><span id="tanda-ubah" class="redup kecil"></span></div></div>';
    ctx.el.innerHTML = h;

    var kotor = false;
    var hitung = function (i) {
      var s = data[i], angka = function (v) { return Rapor.angka(v); }, salah = false;
      var slm = s.slm.map(function (x) { var a = angka(x.s), b = angka(x.tgs); if ((a !== null && isNaN(a)) || (b !== null && isNaN(b))) salah = true; return { s: isNaN(a) ? null : a, tgs: isNaN(b) ? null : b }; });
      var asts = angka(s.asts), asas = angka(s.asas); if ((asts !== null && isNaN(asts)) || (asas !== null && isNaN(asas))) salah = true;
      var hsl = Rapor.baris(slm, isNaN(asts) ? null : asts, isNaN(asas) ? null : asas, c);
      $('[data-ns="' + i + '"]', ctx.el).textContent = Rapor.fmt(hsl.ns);
      var na = $('[data-na="' + i + '"]', ctx.el); na.textContent = Rapor.fmt(hsl.na); na.className = 'hasil na ' + (hsl.na !== null && hsl.na < c.kkm ? 'bawah-kkm' : '');
      $('[data-pred="' + i + '"]', ctx.el).innerHTML = hsl.na === null ? '' : UI.lencana(hsl.predikat, Rapor.warnaPredikat(hsl.na, c));
      s._na = hsl.na; return salah;
    };
    var ringkas = function () {
      var isi = data.filter(function (s) { return s._na !== null && s._na !== undefined; }), tuntas = isi.filter(function (s) { return s._na >= c.kkm; }).length;
      var rata = isi.length ? isi.reduce(function (a, s) { return a + s._na; }, 0) / isi.length : null;
      $('#ringkas-grid', ctx.el).innerHTML = '<b>' + isi.length + '/' + data.length + '</b> siswa bernilai · rata-rata <b>' + (rata === null ? '–' : Rapor.fmt(Math.round(rata * 100) / 100)) + '</b> · tuntas KKM <b>' + tuntas + '</b>';
      $('#tanda-ubah', ctx.el).textContent = kotor ? '● Ada perubahan belum disimpan' : '';
    };
    data.forEach(function (_, i) { hitung(i); }); ringkas();
    var tulis = function (inp, v) {
      var i = +inp.dataset.r, k = inp.dataset.k, s = data[i];
      if (k === 'asts' || k === 'asas') s[k] = v; else s.slm[+k.slice(1)][k.charAt(0) === 's' ? 's' : 'tgs'] = v;
      var x = Rapor.angka(v); inp.classList.toggle('salah', x !== null && isNaN(x));
    };
    var simpanDraf = function () { var b = {}; data.forEach(function (s) { b[s.id] = { slm: s.slm, asts: s.asts, asas: s.asas }; }); st.draf = { id: pg.id, baris: b }; };
    if (ubah) {
      ctx.on('input', '.sel-nilai input', function (e, inp) { tulis(inp, inp.value.trim()); hitung(+inp.dataset.r); kotor = true; simpanDraf(); ringkas(); });
      ctx.on('keydown', '.sel-nilai input', function (e, inp) {
        var semua = $$('.sel-nilai input', ctx.el), per = semua.length / data.length, idx = semua.indexOf(inp), tujuan = null;
        if (e.key === 'Enter' || e.key === 'ArrowDown') tujuan = idx + per; else if (e.key === 'ArrowUp') tujuan = idx - per;
        else if (e.key === 'ArrowRight' && inp.selectionStart === inp.value.length) tujuan = idx + 1; else if (e.key === 'ArrowLeft' && inp.selectionStart === 0) tujuan = idx - 1;
        if (tujuan !== null && semua[tujuan]) { e.preventDefault(); semua[tujuan].focus(); semua[tujuan].select(); }
      });
      /* Tempel blok dari Excel: baris = siswa, kolom = urutan kotak di grid mulai dari kotak aktif */
      ctx.on('paste', '.sel-nilai input', function (e, inp) {
        var teks = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(teks.trim())) return;
        e.preventDefault();
        var semua = $$('.sel-nilai input', ctx.el), per = semua.length / data.length, awal = semua.indexOf(inp), r0 = Math.floor(awal / per), k0 = awal % per, n0 = 0, ubahBaris = {};
        teks.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach(function (baris, di) {
          baris.split('\t').forEach(function (v, dj) {
            var r = r0 + di, k = k0 + dj; if (r >= data.length || k >= per) return;
            var t = semua[r * per + k]; t.value = v.trim(); tulis(t, v.trim()); ubahBaris[r] = 1; n0++;
          });
        });
        Object.keys(ubahBaris).forEach(function (r) { hitung(+r); }); kotor = true; simpanDraf(); ringkas();
        UI.toast(n0 + ' nilai ditempel dari clipboard.');
      });
      ctx.on('focusin', '.sel-nilai input', function (e, inp) { inp.select(); });
    }
    var kirim = function () {
      var salah = $$('.sel-nilai input.salah', ctx.el);
      if (salah.length) { salah[0].focus(); return Promise.reject(new Error('Ada ' + salah.length + ' nilai tidak valid (harus 0–100). Kotak bertanda merah.')); }
      return simpanLalu('rapor.nilai.simpan', { id: pg.id, baris: data.map(function (s) { return { siswa_id: s.id, slm: s.slm, asts: s.asts, asas: s.asas }; }) }, 'rapor-nilai', [['rapor.pengampu.list', Rapor.q(st)], ['rapor.dasbor', Rapor.q(st)]])
        .then(function (r) { kotor = false; delete st.draf; return r; });
    };
    ctx.on('click', '[data-simpan]', function (e, b) {
      b.disabled = true; b.classList.add('memuat');
      kirim().then(function (r) { UI.toast('Nilai ' + r.jumlah + ' siswa tersimpan.'); Router.muatUlang(); }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
    });
    ctx.on('click', '[data-final]', function () {
      UI.konfirmasi('Finalisasi nilai', 'Nilai <b>' + esc(pg.mapel) + ' ' + esc(pg.rombel) + '</b> akan disimpan lalu dikunci. Setelah final, hanya operator yang dapat membuka kunci.', 'Simpan & finalisasi').then(function (ya) {
        if (!ya) return;
        kirim().then(function () { return simpanLalu('rapor.kunci', { id: pg.id, final: true }, 'rapor-nilai'); }).then(function () { UI.toast('Nilai final dan terkunci.'); Router.muatUlang(); }, function (er) { UI.galat(er); Router.muatUlang(); });
      });
    });
    ctx.on('click', '[data-buka-kunci]', function () { simpanLalu('rapor.kunci', { id: pg.id, final: false }, 'rapor-nilai').then(function () { UI.toast('Kunci dibuka. Guru dapat mengubah nilai lagi.'); Router.muatUlang(); }, UI.galat); });
    ctx.on('change', '#jml-slm', function (e, s) {
      var baru = +s.value;
      var hilang = data.some(function (x) { return x.slm.slice(baru).some(function (y) { return y.s !== '' || y.tgs !== ''; }); });
      var lanjut = function () { simpanLalu('rapor.pengampu.slm', { id: pg.id, jumlah_slm: baru }, 'rapor-nilai').then(function () { if (st.draf) { Object.keys(st.draf.baris).forEach(function (k) { var b = st.draf.baris[k]; while (b.slm.length < baru) b.slm.push({ s: '', tgs: '' }); b.slm = b.slm.slice(0, baru); }); } Router.muatUlang(); }, UI.galat); };
      if (!hilang) return lanjut();
      UI.konfirmasi('Kurangi jumlah SLM', 'Kolom SLM ' + (baru + 1) + '–' + n + ' sudah berisi nilai dan akan diabaikan saat disimpan.', 'Ya, kurangi').then(function (ya) { if (ya) lanjut(); else s.value = n; });
    });
    ctx.on('click', '[data-kembali]', function () {
      var pergi = function () { delete st.p; delete st.draf; Router.muatUlang(); };
      if (!kotor) return pergi();
      UI.konfirmasi('Perubahan belum disimpan', 'Tinggalkan halaman tanpa menyimpan? Perubahan tetap diingat sampai Anda menutup aplikasi.', 'Tinggalkan').then(function (ya) { if (ya) { delete st.p; Router.muatUlang(); } });
    });
    ctx.on('click', '[data-ekspor]', function () {
      var baris = data.map(function (s, i) {
        var o = { No: i + 1, NIS: s.nis || '', Nama: s.nama };
        s.slm.forEach(function (x, j) { o['S' + (j + 1)] = Rapor.angka(x.s); o['TGS' + (j + 1)] = Rapor.angka(x.tgs); });
        var hsl = Rapor.baris(s.slm.map(function (x) { return { s: Rapor.angka(x.s), tgs: Rapor.angka(x.tgs) }; }), Rapor.angka(s.asts), Rapor.angka(s.asas), c);
        o.NS = hsl.ns; o.ASTS = Rapor.angka(s.asts); o.ASAS = Rapor.angka(s.asas); o.NA = hsl.na; o.Predikat = hsl.predikat; return o;
      });
      Lib.unduhExcel('Nilai ' + pg.mapel + ' ' + pg.rombel + ' S' + pg.semester + '.xlsx', [{ nama: 'Nilai', baris: baris }]).catch(UI.galat);
    });
  });
}

/* ========================================================================
   LEGER NILAI (wali kelas & operator)
   ======================================================================== */
function pilihRombelRapor(st, rombel) {
  if (Rapor.waliKah()) return '<span class="lencana teal">Rombel ' + esc(rombel.nama) + '</span>';
  return '<select id="f-rombel" class="pilih-kecil">' + (Sesi.boot.rombel || []).map(function (r) { return '<option value="' + r.id + '"' + (r.id === rombel.id ? ' selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') + '</select>';
}
Router.daftar('rapor-leger', {
  judul: 'Leger Nilai', kerangka: 'tabel',
  muat: function (st) { return [['rapor.leger', Rapor.q(st, { rombel_id: st.rombel || '' })]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('rapor.leger', Rapor.q(st, { rombel_id: st.rombel || '' })).then(function (d) {
      if (ctx.basi()) return;
      var c = d.cfg, m = d.mapel;
      var h = '<div class="bilah-alat"><div class="kiri">' + pilihRombelRapor(st, d.rombel) + Rapor.pilihTaSem(st, c) + '</div><div class="kanan"><button class="btn sekunder" data-ekspor>' + ikon('download') + 'Excel</button><button class="btn utama" data-cetak>' + ikon('print') + 'Cetak leger</button></div></div>';
      var belum = m.filter(function (x) { return x.st !== 'lengkap' && x.st !== 'final'; });
      if (belum.length) h += '<div class="kartu catatan">' + ikon('info') + '<div><b>' + belum.length + ' mapel belum lengkap:</b> ' + belum.map(function (x) { return esc(x.mapel) + ' (' + x.terisi + '/' + x.siswa + ')'; }).join(', ') + '. Kolom bertanda arsir masih bisa berubah.</div></div>';
      if (!m.length) h += UI.kosong('Belum ada mapel di rombel ini', 'Operator perlu membuat daftar mapel & pengampu di Pengaturan Rapor.', 'grid');
      else {
        h += '<div class="kartu tanpa-pad"><div class="tabel-wrap"><table class="tabel leger"><thead><tr><th class="lekat-kiri no">No</th><th class="lekat-kiri nama">Nama siswa</th>' +
          m.map(function (x) { return '<th class="' + (x.st === 'lengkap' || x.st === 'final' ? '' : 'arsir-kepala') + '" title="' + esc(x.mapel + ' · ' + (x.guru || '-') + ' · ' + Rapor.status[x.st][0]) + '">' + esc(singkatMapel(x.mapel)) + '</th>'; }).join('') +
          '<th>Jumlah</th><th>Rata-rata</th><th>Rank</th></tr></thead><tbody>' +
          d.baris.map(function (b, i) {
            return '<tr><td class="lekat-kiri no redup">' + (i + 1) + '</td><td class="lekat-kiri nama"><b>' + esc(b.nama) + '</b></td>' + m.map(function (x) { var v = b.nilai[x.id]; return '<td class="angka' + (v !== null && v < c.kkm ? ' bawah-kkm' : '') + '">' + (v === null ? '<span class="redup">–</span>' : Rapor.fmt(v)) + '</td>'; }).join('') +
              '<td class="angka">' + Rapor.fmt(b.jumlah) + '</td><td class="angka"><b>' + Rapor.fmt(b.rata) + '</b></td><td class="angka">' + (b.peringkat ? '<span class="peringkat p' + Math.min(b.peringkat, 4) + '">' + b.peringkat + '</span>' : '–') + '</td></tr>';
          }).join('') + '<tr class="baris-rata"><td class="lekat-kiri no"></td><td class="lekat-kiri nama"><b>Rata-rata kelas</b></td>' + m.map(function (x) { return '<td class="angka"><b>' + Rapor.fmt(d.rataMapel[x.id]) + '</b></td>'; }).join('') + '<td colspan="3"></td></tr></tbody></table></div></div>';
      }
      ctx.el.innerHTML = h;
      Rapor.pasangTaSem(ctx);
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-ekspor]', function () {
        var baris = d.baris.map(function (b, i) { var o = { No: i + 1, NIS: b.nis || '', NISN: b.nisn || '', Nama: b.nama }; m.forEach(function (x) { o[x.mapel] = b.nilai[x.id]; }); o.Jumlah = b.jumlah; o['Rata-rata'] = b.rata; o.Peringkat = b.peringkat; return o; });
        Lib.unduhExcel('Leger ' + d.rombel.nama + ' S' + d.semester + ' ' + d.ta.replace('/', '-') + '.xlsx', [{ nama: 'Leger', baris: baris }]).catch(UI.galat);
      });
      ctx.on('click', '[data-cetak]', function () {
        Q('config.get', {}).then(function (cf) {
          var s = cf.sekolah, isi = Cetak.kop(s) + '<h1>LEGER NILAI RAPOR</h1><h2>Kelas ' + esc(d.rombel.nama) + ' · Semester ' + d.semester + ' · Tahun Ajaran ' + esc(d.ta) + '</h2>' +
            '<table><thead><tr><th>No</th><th>NIS</th><th>Nama</th>' + m.map(function (x) { return '<th>' + esc(singkatMapel(x.mapel)) + '</th>'; }).join('') + '<th>Jml</th><th>Rata</th><th>Rank</th></tr></thead><tbody>' +
            d.baris.map(function (b, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(b.nis || '') + '</td><td>' + esc(b.nama) + '</td>' + m.map(function (x) { return '<td class="tengah">' + Rapor.fmt(b.nilai[x.id]) + '</td>'; }).join('') + '<td class="tengah">' + Rapor.fmt(b.jumlah) + '</td><td class="tengah">' + Rapor.fmt(b.rata) + '</td><td class="tengah">' + (b.peringkat || '') + '</td></tr>'; }).join('') +
            '</tbody></table><p style="font-size:8.5pt">Keterangan: ' + m.map(function (x) { return esc(singkatMapel(x.mapel)) + ' = ' + esc(x.mapel); }).join('; ') + '</p>' +
            Cetak.ttd(s, '<div class="ttd-blok"><div>&nbsp;</div><div>Wali Kelas,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(d.rombel.wali_nama || '..............................') + '</div><div>NIP. ' + esc(d.rombel.wali_nip || '-') + '</div></div>');
          Cetak.buka('Leger ' + d.rombel.nama, isi, { mendatar: true });
        }, UI.galat);
      });
    });
  }
});

/* ========================================================================
   RAPOR & KEHADIRAN (ekskul, ketidakhadiran, catatan wali, cetak rapor)
   ======================================================================== */
Router.daftar('rapor-cetak', {
  judul: 'Rapor & Kehadiran', kerangka: 'tabel',
  muat: function (st) { return [['rapor.leger', Rapor.q(st, { rombel_id: st.rombel || '' })]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('rapor.leger', Rapor.q(st, { rombel_id: st.rombel || '' })).then(function (d) {
      if (ctx.basi()) return;
      var h = '<div class="bilah-alat"><div class="kiri">' + pilihRombelRapor(st, d.rombel) + Rapor.pilihTaSem(st, d.cfg) + '</div><div class="kanan"><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor Excel</button><button class="btn utama" data-cetak-semua>' + ikon('print') + 'Cetak rapor 1 kelas</button></div></div>';
      h += '<div class="kartu"><div class="kartu-kepala"><h3>' + d.baris.length + ' siswa · ' + esc(d.rombel.nama) + '</h3><span class="redup kecil">Klik Ubah untuk mengisi kehadiran, ekstrakurikuler, dan catatan wali kelas.</span></div>' +
        tabel([{ judul: 'No' }, { judul: 'Nama' }, { judul: 'Rata-rata', kelas: 'angka' }, { judul: 'Rank', kelas: 'angka' }, { judul: 'S' }, { judul: 'I' }, { judul: 'A' }, { judul: 'Ekstrakurikuler' }, { judul: 'Catatan wali' }, { judul: '', kelas: 'aksi' }],
          d.baris.map(function (b, i) {
            return '<tr><td class="redup">' + (i + 1) + '</td><td><b>' + esc(b.nama) + '</b><small class="blok redup">' + b.terisi + '/' + d.mapel.length + ' mapel bernilai</small></td><td class="angka">' + Rapor.fmt(b.rata) + '</td><td class="angka">' + (b.peringkat || '–') + '</td>' +
              '<td>' + b.sakit + '</td><td>' + b.izin + '</td><td>' + b.alpha + '</td><td><small>' + (b.ekstra.length ? esc(b.ekstra.map(function (e) { return e.nama + (e.nilai ? ' (' + e.nilai + ')' : ''); }).join(', ')) : '<span class="redup">–</span>') + '</small></td>' +
              '<td><small>' + (b.catatan ? esc(b.catatan.length > 60 ? b.catatan.slice(0, 60) + '…' : b.catatan) : '<span class="redup">Belum ada</span>') + '</small></td>' +
              '<td class="aksi"><button class="btn-ikon" data-ubah="' + b.id + '" title="Ubah kehadiran, ekskul, catatan">' + ikon('edit') + '</button><button class="btn-ikon" data-cetak="' + b.id + '" title="Cetak rapor">' + ikon('print') + '</button></td></tr>';
          }), 'Belum ada siswa di rombel ini') + '</div>';
      ctx.el.innerHTML = h;
      Rapor.pasangTaSem(ctx);
      var cari = function (id) { return d.baris.filter(function (b) { return b.id === id; })[0]; };
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-ubah]', function (e, b) { formWaliRapor(cari(b.dataset.ubah), d, st); });
      ctx.on('click', '[data-cetak]', function (e, b) { cetakRapor(d.rombel.id, [b.dataset.cetak], st, b); });
      ctx.on('click', '[data-cetak-semua]', function (e, b) { cetakRapor(d.rombel.id, null, st, b); });
      ctx.on('click', '[data-impor]', function () { imporRaporWali(d, st); });
    });
  }
});
function formWaliRapor(b, d, st) {
  var ek = b.ekstra.concat([{}, {}, {}]).slice(0, 3);
  return UI.modal({
    judul: b.nama, lebar: 'lebar',
    isi: '<div class="form-grid"><div class="form-judul">Ketidakhadiran (hari)</div>' +
      [['sakit', 'Sakit'], ['izin', 'Izin'], ['alpha', 'Tanpa keterangan']].map(function (x) { return '<label class="fld sepertiga"><span>' + x[1] + '</span><input type="number" min="0" name="' + x[0] + '" value="' + b[x[0]] + '"></label>'; }).join('') +
      '<div class="form-judul">Ekstrakurikuler</div>' + ek.map(function (e, i) {
        return '<label class="fld setengah"><span>Kegiatan ' + (i + 1) + '</span><input name="ek_nama_' + i + '" value="' + esc(e.nama || '') + '" placeholder="' + (i ? '' : 'Mis. Pramuka') + '"></label>' +
          '<label class="fld seperenam"><span>Predikat</span><select name="ek_nilai_' + i + '">' + ['', 'A', 'B', 'C', 'D'].map(function (v) { return '<option' + (v === (e.nilai || '') ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>' +
          '<label class="fld sepertiga"><span>Keterangan</span><input name="ek_ket_' + i + '" value="' + esc(e.keterangan || '') + '"></label>';
      }).join('') +
      '<div class="form-judul">Catatan wali kelas</div><label class="fld penuh"><textarea name="catatan" rows="4" maxlength="600" placeholder="Mis. Pertahankan semangat belajarmu dan tingkatkan kedisiplinan.">' + esc(b.catatan) + '</textarea><small>Maks. 600 karakter, tercetak di rapor.</small></label></div>',
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
      var v = Form.baca(el), ekstra = [0, 1, 2].map(function (i) { return { nama: v['ek_nama_' + i], nilai: v['ek_nilai_' + i], keterangan: v['ek_ket_' + i] }; }).filter(function (e) { return e.nama; });
      return simpanLalu('rapor.wali.simpan', Rapor.q(st, { rombel_id: d.rombel.id, baris: [{ siswa_id: b.id, sakit: v.sakit, izin: v.izin, alpha: v.alpha, catatan: v.catatan, ekstra: ekstra }] }), 'rapor-cetak')
        .then(function () { UI.toast('Data rapor ' + b.nama + ' tersimpan.'); Router.muatUlang(); });
    } }]
  });
}
function cetakRapor(rombelId, ids, st, tombol) {
  if (tombol) tombol.classList.add('memuat');
  return Promise.all([Q('rapor.cetak', Rapor.q(st, { rombel_id: rombelId, siswa_ids: ids || [] })), Q('config.get', {})]).then(function (h) {
    if (tombol) tombol.classList.remove('memuat');
    var d = h[0], s = h[1].sekolah, c = d.cfg, r = d.rombel, fase = r.tingkat === 'X' ? 'E' : 'F';
    var tgl = c.tanggal_rapor ? Fmt.tgl(c.tanggal_rapor) : (s.tanggal_cetak || Fmt.hariIni());
    var hal = d.siswa.map(function (b) {
      return '<div class="hal">' + Cetak.kop(s) + '<h1>LAPORAN HASIL BELAJAR</h1>' +
        '<table class="tanpa-garis identitas"><tr><td style="width:120px">Nama</td><td>: <b>' + esc(b.nama) + '</b></td><td style="width:110px">Kelas</td><td>: ' + esc(r.nama) + '</td></tr>' +
        '<tr><td>NIS / NISN</td><td>: ' + esc((b.nis || '-') + ' / ' + (b.nisn || '-')) + '</td><td>Fase</td><td>: ' + fase + '</td></tr>' +
        '<tr><td>Sekolah</td><td>: ' + esc(s.nama) + '</td><td>Semester</td><td>: ' + d.semester + ' (' + (d.semester === '1' ? 'Ganjil' : 'Genap') + ')</td></tr>' +
        '<tr><td>Alamat</td><td>: ' + esc([s.alamat, s.kecamatan].filter(Boolean).join(', ')) + '</td><td>Tahun Ajaran</td><td>: ' + esc(d.ta) + '</td></tr></table>' +
        '<table><thead><tr><th style="width:28px">No</th><th style="width:34%">Mata Pelajaran</th><th style="width:60px">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>' +
        b.nilaiMapel.map(function (n, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(n.mapel) + '</td><td class="tengah"><b>' + (n.na === null ? '' : Math.round(n.na)) + '</b></td><td style="font-size:9pt">' + esc(n.deskripsi) + '</td></tr>'; }).join('') +
        '</tbody></table>' +
        '<table><thead><tr><th style="width:28px">No</th><th style="width:34%">Ekstrakurikuler</th><th style="width:60px">Predikat</th><th>Keterangan</th></tr></thead><tbody>' +
        (b.ekstra.length ? b.ekstra.map(function (e, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(e.nama) + '</td><td class="tengah">' + esc(e.nilai || '') + '</td><td>' + esc(e.keterangan || '') + '</td></tr>'; }).join('') : '<tr><td class="tengah">1</td><td>-</td><td></td><td></td></tr>') + '</tbody></table>' +
        '<div style="display:flex;gap:12px;page-break-inside:avoid"><table style="width:40%"><thead><tr><th colspan="2">Ketidakhadiran</th></tr></thead><tbody><tr><td>Sakit</td><td class="tengah">' + b.sakit + ' hari</td></tr><tr><td>Izin</td><td class="tengah">' + b.izin + ' hari</td></tr><tr><td>Tanpa keterangan</td><td class="tengah">' + b.alpha + ' hari</td></tr></tbody></table>' +
        '<table style="flex:1"><thead><tr><th>Catatan Wali Kelas</th></tr></thead><tbody><tr><td style="height:62px">' + esc(b.catatan || '') + '</td></tr></tbody></table></div>' +
        '<div class="ttd" style="margin-top:16px"><div class="ttd-blok"><div>&nbsp;</div><div>Orang Tua/Wali,</div><div class="ttd-ruang"></div><div>..............................</div></div>' +
        '<div class="ttd-blok"><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(tgl) + '</div><div>Wali Kelas,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(r.wali_nama || '..............................') + '</div><div>NIP. ' + esc(r.wali_nip || '-') + '</div></div></div>' +
        '<div class="ttd" style="justify-content:center;margin-top:4px"><div class="ttd-blok"><div>Mengetahui,</div><div>' + esc(s.kepsek_jabatan || 'Kepala Sekolah') + '</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.kepsek_nama) + '</div><div>NIP. ' + esc(s.kepsek_nip || '-') + '</div></div></div></div>';
    }).join('');
    if (!d.siswa.length) return UI.toast('Tidak ada siswa untuk dicetak.', 'galat');
    Cetak.buka('Rapor ' + r.nama + (d.siswa.length === 1 ? ' ' + d.siswa[0].nama : ''), hal);
  }, function (er) { if (tombol) tombol.classList.remove('memuat'); UI.galat(er); });
}

/* ========================================================================
   PENGATURAN RAPOR (operator): bobot, KKM, predikat, tenggat, pengampu
   ======================================================================== */
Router.daftar('rapor-atur', {
  judul: 'Pengaturan Rapor', kerangka: 'form',
  muat: function (st) { return [['rapor.config', {}], ['rapor.pengampu.list', Rapor.q(st, { rombel_id: st.rombel || '' })]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Promise.all([Q('rapor.config', {}), Q('rapor.pengampu.list', Rapor.q(st, { rombel_id: st.rombel || '' }))]).then(function (h) {
      if (ctx.basi()) return;
      var k = h[0], c = k.cfg, d = h[1], guruOpsi = [['', '— belum ditentukan —']].concat(k.guru.map(function (g) { return [g.id, g.nama + (g.peran === 'walikelas' ? ' (wali kelas)' : '')]; }));
      var F = [
        { judul: 'Bobot nilai' },
        { k: 'bobot_s', label: 'Bobot S (sumatif) dalam SLM, %', tipe: 'number', lebar: 'sepertiga' }, { k: 'bobot_tgs', label: 'Bobot TGS (tugas) dalam SLM, %', tipe: 'number', lebar: 'sepertiga' },
        { k: 'bobot_ns', label: 'Bobot NS', tipe: 'number', lebar: 'sepertiga' }, { k: 'bobot_asts', label: 'Bobot ASTS', tipe: 'number', lebar: 'sepertiga' }, { k: 'bobot_asas', label: 'Bobot ASAS', tipe: 'number', lebar: 'sepertiga' },
        { judul: 'KKM & predikat' },
        { k: 'kkm', label: 'KKM', tipe: 'number', lebar: 'sepertiga' }, { k: 'batas_sm', label: 'Batas sangat mampu', tipe: 'number', lebar: 'sepertiga' }, { k: 'batas_m', label: 'Batas mampu', tipe: 'number', lebar: 'sepertiga' }, { k: 'batas_cm', label: 'Batas cukup mampu', tipe: 'number', lebar: 'sepertiga' },
        { k: 'label_sm', label: 'Label ≥ batas tertinggi', lebar: 'sepertiga' }, { k: 'label_m', label: 'Label kedua', lebar: 'sepertiga' }, { k: 'label_cm', label: 'Label ketiga', lebar: 'sepertiga' }, { k: 'label_pb', label: 'Label di bawah batas', lebar: 'sepertiga' },
        { judul: 'Periode & tenggat' },
        { k: 'semester', label: 'Semester aktif', tipe: 'select', opsi: [['1', 'Semester 1 (Ganjil)'], ['2', 'Semester 2 (Genap)']], lebar: 'sepertiga' },
        { k: 'batas_input', label: 'Batas input nilai guru', tipe: 'date', lebar: 'sepertiga' }, { k: 'tanggal_rapor', label: 'Tanggal di rapor', tipe: 'date', lebar: 'sepertiga', bantuan: 'Kosong = tanggal cetak' },
        { k: 'slm_bawaan', label: 'Jumlah SLM bawaan', tipe: 'number', lebar: 'sepertiga' }
      ];
      var hh = '<div class="kartu"><div class="kartu-kepala"><h3>Rumus & predikat</h3><span class="redup kecil">Mengubah bobot menghitung ulang nilai akhir semester aktif.</span></div><form id="form-rapor">' + Form.html(F, c) +
        '<div class="aksi-form"><button class="btn utama" type="submit">' + ikon('check') + 'Simpan pengaturan</button></div></form></div>';
      hh += '<div class="kartu"><div class="kartu-kepala"><h3>Mapel & guru pengampu · Semester ' + d.semester + ' ' + esc(d.ta) + '</h3><div class="kanan-kecil">' +
        '<select id="f-rombel" class="pilih-kecil"><option value="">Semua rombel</option>' + (Sesi.boot.rombel || []).map(function (r) { return '<option value="' + r.id + '"' + (r.id === st.rombel ? ' selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') + '</select>' +
        Rapor.pilihTaSem(st, c) + '<button class="btn sekunder" data-otomatis>' + ikon('refresh') + 'Buat dari mapel rombel</button><button class="btn utama" data-tambah>' + ikon('plus') + 'Tambah</button></div></div>' +
        tabel([{ judul: 'Rombel' }, { judul: 'Mapel' }, { judul: 'Guru pengampu' }, { judul: 'SLM' }, { judul: 'Progres' }, { judul: 'Status' }, { judul: '', kelas: 'aksi' }],
          d.pengampu.map(function (p) {
            return '<tr><td class="nowrap">' + esc(p.rombel) + '</td><td>' + esc(p.mapel) + '</td><td>' + (p.guru ? esc(p.guru) : '<span class="teks-merah">Belum ditentukan</span>') + '</td><td>' + p.jumlah_slm + '</td><td class="nowrap">' + p.terisi + '/' + p.siswa + '</td><td>' + Rapor.lencana(p.st) + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-ubah="' + p.id + '" title="Ubah">' + ikon('edit') + '</button>' + (p.final ? '<button class="btn-ikon" data-buka="' + p.id + '" title="Buka kunci">' + ikon('unlock') + '</button>' : '') + '<button class="btn-ikon bahaya" data-hapus="' + p.id + '" title="Hapus">' + ikon('trash') + '</button></td></tr>';
          }), 'Belum ada mapel. Klik "Buat dari mapel rombel" untuk membuat semua mapel tiap rombel sekaligus.') + '</div>';
      ctx.el.innerHTML = hh;
      Rapor.pasangTaSem(ctx);
      var cari = function (id) { return d.pengampu.filter(function (p) { return p.id === id; })[0]; };
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel = s.value; Router.muatUlang(); });
      ctx.on('submit', '#form-rapor', function (e, f) {
        e.preventDefault(); var b = $('[type=submit]', f); b.disabled = true; b.classList.add('memuat');
        simpanLalu('rapor.configSimpan', Form.baca(f), 'rapor-atur', [['rapor.dasbor', Rapor.q(st)]]).then(function () { UI.toast('Pengaturan rapor tersimpan.'); Router.muatUlang(); }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); Form.tandaiGalat(f, er); });
      });
      var form = function (p) {
        p = p || { rombel_id: st.rombel || '', jumlah_slm: c.slm_bawaan };
        var rb = (Sesi.boot.rombel || []).filter(function (r) { return r.id === p.rombel_id; })[0];
        return UI.modal({ judul: p.id ? 'Ubah ' + p.mapel + ' · ' + p.rombel : 'Tambah mapel & pengampu',
          isi: Form.html([{ k: 'rombel_id', label: 'Rombel', tipe: 'select', opsi: opsiRombel(), wajib: true, lebar: 'setengah' }, { k: 'mapel', label: 'Mata pelajaran', wajib: true, lebar: 'setengah', placeholder: 'Mis. Matematika' },
            { k: 'guru_id', label: 'Guru pengampu', tipe: 'select', opsi: guruOpsi, lebar: 'setengah', bantuan: 'Daftar akun peran Guru Mapel, Wali Kelas, dan Operator. Tambah akun guru di menu Pengguna & Peran.' },
            { k: 'jumlah_slm', label: 'Jumlah SLM (1–30)', tipe: 'number', wajib: true, lebar: 'setengah' }], p) + '<datalist id="dl-mapel">' + ((rb && rb.mapel) || []).map(function (m) { return '<option value="' + esc(m) + '">'; }).join('') + '</datalist>',
          saatBuka: function (el) { $('[name=mapel]', el).setAttribute('list', 'dl-mapel'); },
          tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
            var v = Form.baca(el); v.id = p.id || ''; v.ta = d.ta; v.semester = d.semester;
            return simpanLalu('rapor.pengampu.simpan', v, 'rapor-atur').then(function () { UI.toast('Tersimpan.'); Router.muatUlang(); });
          } }] });
      };
      ctx.on('click', '[data-tambah]', function () { form(); });
      ctx.on('click', '[data-ubah]', function (e, b) { form(cari(b.dataset.ubah)); });
      ctx.on('click', '[data-buka]', function (e, b) { simpanLalu('rapor.kunci', { id: b.dataset.buka, final: false }, 'rapor-atur').then(function () { UI.toast('Kunci dibuka.'); Router.muatUlang(); }, UI.galat); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var p = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus mapel', 'Hapus <b>' + esc(p.mapel) + '</b> di ' + esc(p.rombel) + '? ' + (p.terisi ? '<b>' + p.terisi + ' nilai siswa ikut terhapus.</b>' : ''), 'Hapus', true).then(function (ya) {
          if (ya) simpanLalu('rapor.pengampu.hapus', { id: p.id }, 'rapor-atur').then(function () { UI.toast('Dihapus.'); Router.muatUlang(); }, UI.galat);
        });
      });
      ctx.on('click', '[data-otomatis]', function (e, b) {
        b.disabled = true; b.classList.add('memuat');
        simpanLalu('rapor.pengampu.otomatis', Rapor.q(st, { rombel_id: st.rombel || '' }), 'rapor-atur').then(function (r) { UI.toast(r.jumlah ? r.jumlah + ' mapel dibuat. Tetapkan guru pengampunya.' : 'Semua mapel rombel sudah ada.'); Router.muatUlang(); }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      });
    });
  }
});

/* ---------- Impor Excel kehadiran, ekstrakurikuler & catatan wali (Rapor & Kehadiran) ---------- */
var KOLOM_RAPOR_WALI = ['id', 'nis', 'nisn', 'nama', 'sakit', 'izin', 'alpha', 'ekskul_1', 'predikat_1', 'keterangan_1', 'ekskul_2', 'predikat_2', 'keterangan_2', 'ekskul_3', 'predikat_3', 'keterangan_3', 'catatan_wali'];
var PETUNJUK_RAPOR_WALI = {
  id: [0, 'Kode siswa di AKSARA (sudah terisi di template). Jangan diubah; dipakai untuk mencocokkan siswa.'],
  nis: [0, 'NIS siswa. Dipakai bila kolom id kosong.'],
  nisn: [0, 'NISN siswa. Dipakai bila kolom id kosong.'],
  nama: [1, 'Nama siswa. Dipakai untuk mencocokkan bila id, NIS, dan NISN kosong.'],
  sakit: [0, 'Jumlah hari sakit (angka 0–365). Kosong = tidak diubah.'],
  izin: [0, 'Jumlah hari izin (angka 0–365). Kosong = tidak diubah.'],
  alpha: [0, 'Jumlah hari tanpa keterangan (angka 0–365). Kosong = tidak diubah.'],
  ekskul_1: [0, 'Nama kegiatan ekstrakurikuler pertama, misalnya Pramuka. Bila semua kolom ekskul kosong, ekskul lama tidak diubah.'],
  predikat_1: [0, 'A, B, C, atau D.'],
  keterangan_1: [0, 'Keterangan singkat, misalnya "Aktif dan disiplin".'],
  ekskul_2: [0, 'Ekstrakurikuler kedua (boleh kosong).'], predikat_2: [0, 'A, B, C, atau D.'], keterangan_2: [0, ''],
  ekskul_3: [0, 'Ekstrakurikuler ketiga (boleh kosong).'], predikat_3: [0, 'A, B, C, atau D.'], keterangan_3: [0, ''],
  catatan_wali: [0, 'Catatan wali kelas untuk rapor, maksimal 600 karakter. Kosong = tidak diubah.']
};
function imporRaporWali(d, st) {
  var r = d.rombel;
  var cari = function (b) {
    var id = String(b.id || '').trim(), nisn = String(b.nisn || '').trim(), nis = String(b.nis || '').trim(), nm = String(b.nama || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return d.baris.filter(function (s) { return id && s.id === id; })[0] || d.baris.filter(function (s) { return nisn && String(s.nisn || '') === nisn; })[0] ||
      d.baris.filter(function (s) { return nis && String(s.nis || '') === nis; })[0] || d.baris.filter(function (s) { return nm && String(s.nama || '').toLowerCase().replace(/\s+/g, ' ') === nm; })[0] || null;
  };
  return Impor.buka({
    judul: 'Impor Kehadiran, Ekskul & Catatan · ' + r.nama,
    ket: 'Template berisi ' + d.baris.length + ' siswa ' + esc(r.nama) + ' semester ' + d.semester + ' beserta data yang sudah ada. Cukup isi atau ubah kolom yang perlu.',
    isiKet: 'Isi lembar pertama. Satu baris = satu siswa. Kolom angka diisi jumlah hari. Sel yang dikosongkan tidak mengubah data lama. Lihat lembar <i>Petunjuk</i> dan <i>Contoh</i>.',
    unduhTemplat: function () {
      return Impor.templat('Template Kehadiran ' + r.nama + ' S' + d.semester + ' ' + String(d.ta).replace('/', '-') + '.xlsx', 'Kehadiran ' + r.nama, KOLOM_RAPOR_WALI, PETUNJUK_RAPOR_WALI,
        [{ id: '(otomatis)', nis: '2425001', nisn: '0091234567', nama: 'MARIA GORETI KEWA', sakit: 2, izin: 1, alpha: 0, ekskul_1: 'Pramuka', predikat_1: 'A', keterangan_1: 'Aktif dan disiplin', ekskul_2: 'Paduan Suara', predikat_2: 'B', keterangan_2: '', ekskul_3: '', predikat_3: '', keterangan_3: '', catatan_wali: 'Pertahankan semangat belajarmu dan tingkatkan kedisiplinan.' }],
        d.baris.map(function (s) {
          var o = { id: s.id, nis: s.nis || '', nisn: s.nisn || '', nama: s.nama, sakit: s.sakit, izin: s.izin, alpha: s.alpha, catatan_wali: s.catatan || '' };
          [0, 1, 2].forEach(function (i) { var e = s.ekstra[i] || {}; o['ekskul_' + (i + 1)] = e.nama || ''; o['predikat_' + (i + 1)] = e.nilai || ''; o['keterangan_' + (i + 1)] = e.keterangan || ''; });
          return o;
        }));
    },
    olah: function (aoa) {
      var baris = Impor.keObjek(aoa).baris.map(function (x) { var o = {}; Object.keys(x).forEach(function (k) { o[k.trim().toLowerCase().replace(/\s+/g, '_')] = String(x[k]).trim(); }); return o; });
      if (!baris.length || baris[0].nama === undefined) throw new Error('Kolom "nama" tidak ditemukan. Gunakan template dari tombol Unduh template Excel.');
      var kirim = [], salah = [], tidak = [], sudah = {};
      var hasil = baris.map(function (b, i) {
        var s = cari(b), masalah = [];
        if (!s) { tidak.push(b.nama || ('baris ' + (i + 2))); return { b: b, st: 'tidak' }; }
        if (sudah[s.id]) { masalah.push('siswa muncul dua kali'); } sudah[s.id] = 1;
        var angka = function (k) { var v = String(b[k] === undefined ? '' : b[k]).trim(); if (v === '') return s[k]; if (!/^\d+$/.test(v) || +v > 365) { masalah.push(k + ' harus angka 0–365'); return s[k]; } return +v; };
        var o = { siswa_id: s.id, sakit: angka('sakit'), izin: angka('izin'), alpha: angka('alpha') };
        var adaEk = [1, 2, 3].some(function (n) { return ['ekskul_', 'predikat_', 'keterangan_'].some(function (p) { return String(b[p + n] || '').trim(); }); });
        if (adaEk) {
          o.ekstra = [1, 2, 3].map(function (n) {
            var p = String(b['predikat_' + n] || '').trim().toUpperCase();
            if (p && ['A', 'B', 'C', 'D'].indexOf(p) < 0) { masalah.push('predikat ' + n + ' harus A/B/C/D'); p = ''; }
            return { nama: String(b['ekskul_' + n] || '').trim(), nilai: p, keterangan: String(b['keterangan_' + n] || '').trim() };
          }).filter(function (e) { return e.nama; }).concat(s.ekstra.slice(3));
        } else o.ekstra = s.ekstra;
        var cat = String(b.catatan_wali === undefined ? '' : b.catatan_wali).trim();
        if (cat.length > 600) { masalah.push('catatan lebih dari 600 karakter (dipotong)'); cat = cat.slice(0, 600); }
        o.catatan = cat || s.catatan || '';
        if (masalah.length) salah.push(s.nama + ': ' + masalah.join(', '));
        kirim.push(o);
        return { b: b, s: s, o: o, masalah: masalah };
      });
      var html = '<div class="ringkas-impor"><span class="lencana biru">Template AKSARA · ' + esc(r.nama) + '</span><b>' + kirim.length + ' siswa cocok</b>' + (tidak.length ? '<span class="lencana merah">' + tidak.length + ' tidak ditemukan</span>' : '') + '</div>' +
        tabel([{ judul: 'Nama' }, { judul: 'S', kelas: 'angka' }, { judul: 'I', kelas: 'angka' }, { judul: 'A', kelas: 'angka' }, { judul: 'Ekstrakurikuler' }, { judul: 'Catatan' }, { judul: 'Status' }], hasil.map(function (h) {
          if (h.st === 'tidak') return '<tr><td>' + esc(h.b.nama || '-') + '</td><td colspan="5" class="redup">Tidak ada di rombel ' + esc(r.nama) + '</td><td>' + UI.lencana('Dilewati', 'merah') + '</td></tr>';
          var o = h.o;
          return '<tr><td><b>' + esc(h.s.nama) + '</b></td><td class="angka">' + o.sakit + '</td><td class="angka">' + o.izin + '</td><td class="angka">' + o.alpha + '</td><td><small>' + esc(o.ekstra.map(function (e) { return e.nama + (e.nilai ? ' (' + e.nilai + ')' : ''); }).join(', ') || '–') + '</small></td>' +
            '<td><small>' + esc(o.catatan.length > 50 ? o.catatan.slice(0, 50) + '…' : o.catatan || '–') + '</small></td><td>' + (h.masalah.length ? UI.lencana(h.masalah[0], 'kuning') : UI.lencana('Siap', 'hijau')) + '</td></tr>';
        })) + (salah.length ? '<p class="teks kecil">Nilai yang tidak valid diabaikan (data lama dipakai): ' + esc(salah.slice(0, 5).join('; ')) + (salah.length > 5 ? '; …' : '') + '</p>' : '');
      return { html: html, jumlah: kirim.length, kirim: function () {
        return simpanLalu('rapor.wali.simpan', Rapor.q(st, { rombel_id: r.id, baris: kirim }), 'rapor-cetak').then(function (x) {
          Router.muatUlang();
          return 'Data rapor ' + x.jumlah + ' siswa ' + r.nama + ' tersimpan' + (tidak.length ? ', ' + tidak.length + ' baris dilewati.' : '.');
        });
      } };
    }
  });
}
