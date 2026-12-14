/* ==========================================================================
   AKSARA — Modul Rapor (PRD Raporin), memakai siswa, rombel & akun AKSARA.
   Halaman: Dasbor Rapor, Input Nilai (SLM dinamis + tempel dari Excel),
   Leger Nilai, Rapor & Kehadiran (cetak per siswa/kelas), Pengaturan Rapor.
   Rumus ada di logika-rapor.js (sama dengan server); halaman ini hanya
   menghitung ulang di layar agar NA langsung terlihat saat mengetik.
   ========================================================================== */
aksiBaca('rapor.config rapor.pengampu.list rapor.nilai.get rapor.leger rapor.cetak rapor.dasbor rapor.katrol.list rapor.katrol.data');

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

/* Kalimat capaian: "Mencapai Kompetensi dengan <tingkat> dalam hal <isian guru>." + kalimat khusus per siswa */
Rapor.deskripsi = function (na, mapel, materi, c) {
  if (na === null || na === undefined || na === '') return '';
  na = Number(na); var hal = String(materi || '').trim().replace(/^dalam hal\s+/i, '').replace(/[.\s]+$/, '') || ('capaian pembelajaran ' + mapel);
  var t = na >= c.batas_sm ? 'sangat baik' : na >= c.batas_m ? 'baik' : na >= c.batas_cm ? 'cukup' : '';
  return t ? 'Mencapai Kompetensi dengan ' + t + ' dalam hal ' + hal + '.' : 'Perlu bimbingan dalam hal ' + hal + '.';
};
function formCapaian(pg, d, data, c, ubah) {
  var khusus = {}; d.siswa.forEach(function (s) { khusus[s.id] = s.capaian || ''; });
  var baris = function (materi) {
    return data.map(function (s) {
      var auto = Rapor.deskripsi(s._na, pg.mapel, materi, c);
      return '<tr><td><b>' + esc(s.nama) + '</b></td><td class="angka">' + (s._na === null || s._na === undefined ? '–' : Math.round(s._na)) + '</td><td><small class="redup" data-auto="' + s.id + '">' + esc(auto || 'Belum ada nilai') + '</small>' +
        '<textarea class="capaian-khusus" data-khusus="' + s.id + '" rows="2" maxlength="500" placeholder="Kosongkan untuk memakai kalimat otomatis di atas"' + (ubah ? '' : ' readonly') + '>' + esc(khusus[s.id]) + '</textarea></td></tr>';
    }).join('');
  };
  return UI.modal({ judul: 'Kalimat capaian · ' + pg.mapel + ' ' + pg.rombel, lebar: 'lebar',
    isi: '<label class="fld"><span>Mencapai Kompetensi dengan sangat baik/baik/cukup <b>dalam hal …</b></span><input id="cap-materi" maxlength="300" value="' + esc(pg.capaian || '') + '" placeholder="Mis. menganalisis ayat tentang berkompetisi dalam kebaikan dan etos kerja"' + (ubah ? '' : ' readonly') + '>' +
      '<small>Isi sekali untuk mapel ini. Kata "sangat baik / baik / cukup / perlu bimbingan" dipilih otomatis dari nilai akhir (batas predikat di Pengaturan Rapor).</small></label>' +
      '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Siswa</th><th class="angka">NA</th><th>Kalimat di rapor</th></tr></thead><tbody id="cap-baris">' + baris(pg.capaian) + '</tbody></table></div>',
    tombol: ubah ? [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: ikon('check') + 'Simpan kalimat', kelas: 'utama', aksi: function (el) {
      var p = { id: pg.id, capaian: $('#cap-materi', el).value.trim(), baris: $$('[data-khusus]', el).map(function (t) { return { siswa_id: t.dataset.khusus, capaian: t.value.trim() }; }) };
      return simpanLalu('rapor.capaian.simpan', p, 'rapor-nilai').then(function () { UI.toast('Kalimat capaian tersimpan.'); Router.muatUlang(); return true; });
    } }] : [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }],
    saatBuka: function (el) {
      var inp = $('#cap-materi', el);
      inp.addEventListener('input', debounce(function () { data.forEach(function (s) { var a = $('[data-auto="' + s.id + '"]', el); if (a) a.textContent = Rapor.deskripsi(s._na, pg.mapel, inp.value, c) || 'Belum ada nilai'; }); }, 150));
    } });
}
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
      '<button class="btn sekunder" data-capaian>' + ikon('edit') + 'Kalimat capaian</button>' + (ubah ? '<button class="btn sekunder" data-impor-nilai>' + ikon('upload') + 'Impor Excel</button>' : '') + '<button class="btn sekunder" data-ekspor>' + ikon('download') + 'Excel</button>' +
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
    ctx.on('click', '[data-capaian]', function () {
      if (kotor) return UI.toast('Simpan nilai dulu sebelum mengatur kalimat capaian.', 'galat');
      formCapaian(pg, d, data, c, ubah);
    });
    ctx.on('click', '[data-impor-nilai]', function () {
      if (kotor) return UI.toast('Simpan dulu perubahan di layar sebelum mengimpor.', 'galat');
      imporNilaiMapel(ctx, pg, d, data, n);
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
  muat: function (st) { return [['rapor.leger', Rapor.q(st, { rombel_id: st.rombel || '', murni: st.murni ? true : undefined })]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('rapor.leger', Rapor.q(st, { rombel_id: st.rombel || '', murni: st.murni ? true : undefined })).then(function (d) {
      if (ctx.basi()) return;
      var c = d.cfg, m = d.mapel, adaKatrol = m.some(function (x) { return x.katrol && x.katrol.metode !== 'murni'; });
      var h = '<div class="bilah-alat"><div class="kiri">' + pilihRombelRapor(st, d.rombel) + Rapor.pilihTaSem(st, c) +
        (adaKatrol ? '<div class="tab-pil"><button data-murni="0" class="' + (st.murni ? '' : 'aktif') + '">Nilai katrol</button><button data-murni="1" class="' + (st.murni ? 'aktif' : '') + '">Nilai murni</button></div>' : '') +
        '</div><div class="kanan"><button class="btn sekunder" data-ekspor>' + ikon('download') + 'Excel</button><button class="btn utama" data-cetak>' + ikon('print') + 'Cetak leger</button></div></div>';
      if (adaKatrol) h += '<div class="kartu catatan">' + ikon('chart') + '<div>' + (st.murni ? '<b>Menampilkan nilai murni</b> (sebelum katrol).' : '<b>Menampilkan nilai sesudah katrol</b>, sama dengan yang tercetak di rapor.') + ' Mapel berkatrol: ' + m.filter(function (x) { return x.katrol.metode !== 'murni'; }).map(function (x) { return esc(x.mapel) + ' (' + (x.katrol.metode === 'kkm' ? 'angkat KKM' : 'linear ' + x.katrol.bawah + '–' + x.katrol.atas) + ')'; }).join(', ') + '.</div></div>';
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
      ctx.on('click', '[data-murni]', function (e, b) { st.murni = b.dataset.murni === '1'; Router.muatUlang(); });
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
      var h = '<div class="bilah-alat"><div class="kiri">' + pilihRombelRapor(st, d.rombel) + Rapor.pilihTaSem(st, d.cfg) + '</div><div class="kanan"><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor Excel</button><button class="btn sekunder" data-pelengkap-semua>' + ikon('file') + 'Pelengkap rapor 1 kelas</button><button class="btn utama" data-cetak-semua>' + ikon('print') + 'Cetak rapor 1 kelas</button></div></div>';
      var kokur = Kokur.aktif(d.cfg);
      h += '<div class="kartu"><div class="kartu-kepala"><h3>' + d.baris.length + ' siswa · ' + esc(d.rombel.nama) + '</h3><span class="redup kecil">Klik Ubah untuk mengisi kehadiran, ekstrakurikuler, dan catatan wali kelas.</span></div>' +
        tabel([{ judul: 'No' }, { judul: 'Nama' }, { judul: 'Rata-rata', kelas: 'angka' }, { judul: 'Rank', kelas: 'angka' }, { judul: 'S' }, { judul: 'I' }, { judul: 'A' }, { judul: 'Ekstrakurikuler' }, { judul: 'Catatan wali' }].concat(kokur ? [{ judul: 'Kokurikuler' }] : []).concat([{ judul: '', kelas: 'aksi' }]),
          d.baris.map(function (b, i) {
            return '<tr><td class="redup">' + (i + 1) + '</td><td><b>' + esc(b.nama) + '</b><small class="blok redup">' + b.terisi + '/' + d.mapel.length + ' mapel bernilai</small></td><td class="angka">' + Rapor.fmt(b.rata) + '</td><td class="angka">' + (b.peringkat || '–') + '</td>' +
              '<td>' + b.sakit + '</td><td>' + b.izin + '</td><td>' + b.alpha + '</td><td><small>' + (b.ekstra.length ? esc(b.ekstra.map(function (e) { return e.nama + (e.nilai ? ' (' + e.nilai + ')' : ''); }).join(', ')) : '<span class="redup">–</span>') + '</small></td>' +
              '<td><small>' + (b.catatan ? esc(b.catatan.length > 60 ? b.catatan.slice(0, 60) + '…' : b.catatan) : '<span class="redup">Belum ada</span>') + '</small></td>' +
              (kokur ? '<td><small>' + (b.kokurikuler ? esc(b.kokurikuler.length > 50 ? b.kokurikuler.slice(0, 50) + '…' : b.kokurikuler) : '<span class="redup">Belum ada</span>') + '</small></td>' : '') +
              '<td class="aksi"><button class="btn-ikon" data-ubah="' + b.id + '" title="Ubah kehadiran, ekskul, catatan' + (kokur ? ', kokurikuler' : '') + '">' + ikon('edit') + '</button><button class="btn-ikon" data-cetak="' + b.id + '" title="Cetak rapor">' + ikon('print') + '</button><button class="btn-ikon" data-pelengkap="' + b.id + '" title="Cetak pelengkap rapor">' + ikon('file') + '</button></td></tr>';
          }), 'Belum ada siswa di rombel ini') + '</div>';
      ctx.el.innerHTML = h;
      Rapor.pasangTaSem(ctx);
      var cari = function (id) { return d.baris.filter(function (b) { return b.id === id; })[0]; };
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-ubah]', function (e, b) { formWaliRapor(cari(b.dataset.ubah), d, st); });
      ctx.on('click', '[data-cetak]', function (e, b) { cetakRapor(d.rombel.id, [b.dataset.cetak], st, b); });
      ctx.on('click', '[data-cetak-semua]', function (e, b) { cetakRapor(d.rombel.id, null, st, b); });
      ctx.on('click', '[data-impor]', function () { imporRaporWali(d, st); });
      ctx.on('click', '[data-pelengkap]', function (e, b) { CetakPelengkap.pilih(d.rombel.id, [b.dataset.pelengkap], b); });
      ctx.on('click', '[data-pelengkap-semua]', function (e, b) { CetakPelengkap.pilih(d.rombel.id, null, b); });
    });
  }
});
/* ---------- Kokurikuler: diisi wali kelas bila diaktifkan di Pengaturan Rapor ---------- */
var Kokur = {
  DIMENSI: ['Keimanan dan Ketakwaan terhadap Tuhan YME', 'Kewargaan', 'Penalaran Kritis', 'Kreativitas', 'Kolaborasi', 'Kemandirian', 'Kesehatan', 'Komunikasi'],
  CAPAIAN: [['sangat baik', 'menunjukkan perkembangan yang sangat baik'], ['baik', 'menunjukkan perkembangan yang baik'], ['cukup', 'menunjukkan perkembangan yang cukup'], ['perlu bimbingan', 'masih perlu bimbingan']],
  aktif: function (cfg) { return String(cfg && cfg.kokurikuler) === '1'; },
  blok: function (b) {
    var keg = ''; try { keg = localStorage.getItem('aksara_kokur_kegiatan') || ''; } catch (e) { }
    return '<div class="form-judul">Kokurikuler</div><label class="fld penuh"><textarea name="kokurikuler" id="f-kokur" rows="4" maxlength="1000" placeholder="Deskripsi capaian kokurikuler siswa.">' + esc(b.kokurikuler || '') + '</textarea><small>Maks. 1000 karakter, tercetak di kotak Kokurikuler rapor.</small></label>' +
      '<details class="bantu-kokur penuh"><summary>' + ikon('bulb') + 'Bantu susun kalimat dari dimensi profil lulusan</summary><div class="bk-isi">' +
      '<label class="fld"><span>Kegiatan / tema kokurikuler</span><input id="kk-keg" value="' + esc(keg) + '" placeholder="Mis. projek Gaya Hidup Berkelanjutan"></label>' +
      '<div class="bk-lbl">Dimensi yang menonjol (boleh lebih dari satu)</div><div class="chip-pilih">' + Kokur.DIMENSI.map(function (x, i) { return '<label><input type="checkbox" value="' + i + '" data-dim><span>' + esc(x.replace(' terhadap Tuhan YME', '')) + '</span></label>'; }).join('') + '</div>' +
      '<div class="bk-lbl">Tingkat perkembangan</div><div class="bk-aksi"><select id="kk-cap">' + Kokur.CAPAIAN.map(function (c, i) { return '<option value="' + i + '">' + c[0].charAt(0).toUpperCase() + c[0].slice(1) + '</option>'; }).join('') + '</select><button type="button" class="btn sekunder" data-kk-buat>' + ikon('plus') + 'Tambahkan kalimat</button></div></div></details>';
  },
  pasang: function (el, b) {
    el.addEventListener('click', function (e) {
      if (!e.target.closest('[data-kk-buat]')) return;
      var dim = $$('[data-dim]:checked', el).map(function (c) { return Kokur.DIMENSI[+c.value].replace(' terhadap Tuhan YME', ''); });
      if (!dim.length) return UI.toast('Centang minimal satu dimensi.', 'galat');
      var keg = $('#kk-keg', el).value.trim(), cap = Kokur.CAPAIAN[+$('#kk-cap', el).value][1], nama = String(b.nama || '').split(' ')[0];
      try { localStorage.setItem('aksara_kokur_kegiatan', keg); } catch (er) { }
      nama = nama.charAt(0) + nama.slice(1).toLowerCase();
      var daftar = dim.length > 1 ? dim.slice(0, -1).join(', ') + ' dan ' + dim[dim.length - 1] : dim[0];
      var kal = (keg ? 'Melalui kegiatan ' + keg + ', ananda ' : 'Ananda ') + nama + ' ' + cap + ' pada dimensi ' + daftar.toLowerCase() + '.';
      var t = $('#f-kokur', el); t.value = (t.value.trim() ? t.value.trim() + ' ' : '') + kal; t.focus();
      $$('[data-dim]:checked', el).forEach(function (c) { c.checked = false; });
    });
  }
};
function formWaliRapor(b, d, st) {
  var ek = b.ekstra.concat([{}, {}, {}]).slice(0, 3);
  return UI.modal({
    judul: b.nama, lebar: 'lebar', saatBuka: function (el) { if (Kokur.aktif(d.cfg)) Kokur.pasang(el, b); },
    isi: '<div class="form-grid"><div class="form-judul">Ketidakhadiran (hari)</div>' +
      [['sakit', 'Sakit'], ['izin', 'Izin'], ['alpha', 'Tanpa keterangan']].map(function (x) { return '<label class="fld sepertiga"><span>' + x[1] + '</span><input type="number" min="0" name="' + x[0] + '" value="' + b[x[0]] + '"></label>'; }).join('') +
      '<div class="form-judul">Ekstrakurikuler</div>' + ek.map(function (e, i) {
        return '<label class="fld setengah"><span>Kegiatan ' + (i + 1) + '</span><input name="ek_nama_' + i + '" value="' + esc(e.nama || '') + '" placeholder="' + (i ? '' : 'Mis. Pramuka') + '"></label>' +
          '<label class="fld seperenam"><span>Predikat</span><select name="ek_nilai_' + i + '">' + ['', 'A', 'B', 'C', 'D'].map(function (v) { return '<option' + (v === (e.nilai || '') ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>' +
          '<label class="fld sepertiga"><span>Keterangan</span><input name="ek_ket_' + i + '" value="' + esc(e.keterangan || '') + '"></label>';
      }).join('') +
      (Kokur.aktif(d.cfg) ? Kokur.blok(b) : '') +
      '<div class="form-judul">Catatan wali kelas</div><label class="fld penuh"><textarea name="catatan" rows="4" maxlength="600" placeholder="Mis. Pertahankan semangat belajarmu dan tingkatkan kedisiplinan.">' + esc(b.catatan) + '</textarea><small>Maks. 600 karakter, tercetak di rapor.</small></label></div>',
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
      var v = Form.baca(el), ekstra = [0, 1, 2].map(function (i) { return { nama: v['ek_nama_' + i], nilai: v['ek_nilai_' + i], keterangan: v['ek_ket_' + i] }; }).filter(function (e) { return e.nama; });
      return simpanLalu('rapor.wali.simpan', Rapor.q(st, { rombel_id: d.rombel.id, baris: [{ siswa_id: b.id, sakit: v.sakit, izin: v.izin, alpha: v.alpha, catatan: v.catatan, ekstra: ekstra, kokurikuler: Kokur.aktif(d.cfg) ? v.kokurikuler : undefined }] }), 'rapor-cetak')
        .then(function () { UI.toast('Data rapor ' + b.nama + ' tersimpan.'); Router.muatUlang(); });
    } }]
  });
}
/* Cetak rapor sesuai Template Rapor sekolah (tanpa kop, blok identitas, kokurikuler opsional, TTD 3 kolom, kaki halaman) */
var CetakRapor = {
  css: '@page{size:A4 portrait;margin:12mm 15mm 10mm}body{font-family:"DejaVu Sans",Arial,Helvetica,sans-serif;font-size:9.5pt}' +
    '.hr{display:flex;flex-direction:column;min-height:272mm;page-break-after:always}.hr:last-child{page-break-after:auto}.hr-isi{flex:1}' +
    '.idt{width:100%;border-collapse:collapse;margin:0 0 6px}.idt td{border:0;padding:1px 3px;font-size:9.5pt;vertical-align:top}.garis{border-top:1px solid #000;margin:4px 0 14px}' +
    '.judul-r{text-align:center;font-weight:bold;font-size:11.5pt;margin:6px 0 12px}' +
    '.tr{width:100%;border-collapse:collapse;margin:0 0 16px}.tr th,.tr td{border:1px solid #000;padding:4px 5px;font-size:9pt;vertical-align:middle}.tr th{background:#eef1fa;font-weight:bold;text-align:center}' +
    '.kotak{border:1px solid #000;margin:0 0 16px;page-break-inside:avoid}.kotak .kp{background:#eef1fa;font-weight:bold;text-align:center;padding:5px;border-bottom:1px solid #000}.kotak .ki{padding:6px 8px;min-height:90px;font-size:9pt;white-space:pre-line}' +
    '.dua-r{display:flex;gap:22px;margin:0 0 16px;page-break-inside:avoid}.absen{width:36%}.absen td{border:1px solid #000;padding:4px 6px;font-size:9pt}.absen .tk{border-left:0;border-right:0;width:10px;text-align:center}.absen .hr-n{border-left:0;width:56px}' +
    '.ttd-r{display:flex;justify-content:space-between;margin-top:18px;page-break-inside:avoid;font-size:9.5pt}.ttd-r>div{width:32%;text-align:center}.ttd-r .ruang{height:62px}.ttd-r .nm{font-weight:bold;text-decoration:underline}' +
    '.kaki-r{border-top:1px solid #000;margin-top:10px;padding-top:4px;display:flex;justify-content:space-between;font:italic bold 7.5pt "Courier New",monospace}.tengah{text-align:center}',
  estimasi: function (b, kokur) {          // perkiraan tinggi (mm) untuk menentukan apakah rapor dipecah 2 halaman
    var mapel = b.nilaiMapel.reduce(function (a, n) { return a + 5 + 4.2 * Math.max(1, Math.ceil(String(n.deskripsi || '').length / 72)); }, 0);
    return 48 + 12 + mapel + (kokur ? 42 : 0) + 10 + 7 * Math.max(2, b.ekstra.length) + 38 + 40 + 52;
  },
  ekskulKet: function (e) { var k = String(e.keterangan || '').trim(); return e.nilai ? 'Predikat ' + e.nilai + (k ? '. ' + k : '') : k; },
  halaman: function (b, d, s, tgl) {
    var r = d.rombel, fase = r.tingkat === 'X' ? 'E' : 'F', kokur = String(d.cfg.kokurikuler) === '1';
    var alamat = [s.alamat, s.kecamatan && ('Kecamatan ' + String(s.kecamatan).replace(/^Kec(amatan|\.)\s*/i, ''))].filter(Boolean).join('- ');
    var identitas = '<table class="idt"><tr><td style="width:17%">Nama Murid</td><td style="width:48%">: ' + esc(b.nama) + '</td><td style="width:15%">Kelas</td><td>: ' + esc(r.nama) + '</td></tr>' +
      '<tr><td>NIS/NISN</td><td>: ' + esc((b.nis || '-') + ' / ' + (b.nisn || '-')) + '</td><td>Fase</td><td>: ' + fase + '</td></tr>' +
      '<tr><td>Sekolah</td><td>: ' + esc(s.nama) + '</td><td>Semester</td><td>: ' + esc(d.semester) + '</td></tr>' +
      '<tr><td>Alamat</td><td>: ' + esc(alamat) + '</td><td>Tahun Ajaran</td><td>: ' + esc(d.ta) + '</td></tr></table><div class="garis"></div>';
    var mapel = '<div class="judul-r">LAPORAN HASIL BELAJAR</div><table class="tr"><thead><tr><th style="width:26px">No</th><th style="width:27%">Mata Pelajaran</th><th style="width:62px">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>' +
      (b.nilaiMapel.length ? b.nilaiMapel.map(function (n, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(n.mapel) + '</td><td class="tengah">' + (n.na === null ? '' : Math.round(n.na)) + '</td><td style="font-size:8.5pt">' + esc(n.deskripsi) + '</td></tr>'; }).join('') : '<tr><td class="tengah">1</td><td></td><td></td><td></td></tr>') + '</tbody></table>';
    var ek = b.ekstra.length ? b.ekstra : [{}, {}]; if (ek.length < 2) ek = ek.concat([{}]);
    var bawah = (kokur ? '<div class="kotak"><div class="kp">Kokurikuler</div><div class="ki">' + esc(b.kokurikuler || '') + '</div></div>' : '') +
      '<table class="tr"><thead><tr><th style="width:26px;text-align:left">No</th><th style="width:34%">Ekstrakurikuler</th><th>Keterangan</th></tr></thead><tbody>' +
      ek.map(function (e, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(e.nama || '') + '</td><td>' + esc(CetakRapor.ekskulKet(e)) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="dua-r"><table class="tr absen" style="margin:0"><thead><tr><th colspan="3">Ketidakhadiran</th></tr></thead><tbody>' +
      [['Sakit', b.sakit], ['Izin', b.izin], ['Tanpa Keterangan', b.alpha]].map(function (x) { return '<tr><td>' + x[0] + '</td><td class="tk">:</td><td class="hr-n">' + (x[1] || x[1] === 0 ? x[1] : '') + ' hari</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="kotak" style="flex:1;margin:0"><div class="kp">Catatan Wali Kelas</div><div class="ki" style="min-height:62px">' + esc(b.catatan || '') + '</div></div></div>' +
      '<div class="kotak"><div class="kp">Tanggapan Orang Tua/Wali Murid</div><div class="ki" style="min-height:80px"></div></div>' +
      '<div class="ttd-r"><div><div>&nbsp;</div><div>Orang Tua Murid</div><div class="ruang"></div><div>......................................</div></div>' +
      '<div><div>&nbsp;</div><div>' + esc(s.kepsek_jabatan || 'Kepala Sekolah') + '</div><div class="ruang"></div><div class="nm">' + esc(s.kepsek_nama || '') + '</div><div>NIP ' + esc(s.kepsek_nip || '') + '</div></div>' +
      '<div><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(tgl) + '</div><div>Wali Kelas</div><div class="ruang"></div><div class="nm">' + esc(r.wali_nama || '......................................') + '</div><div>NIP ' + esc(r.wali_nip || '') + '</div></div></div>';
    var kaki = function (n) { return '<div class="kaki-r"><span>' + esc(r.nama) + ' &nbsp;| ' + esc(b.nama) + ' | ' + esc(b.nis || '-') + '</span><span>Halaman &nbsp;: ' + n + '</span></div>'; };
    if (CetakRapor.estimasi(b, kokur) <= 265) return '<div class="hr"><div class="hr-isi">' + identitas + mapel + bawah + '</div>' + kaki(1) + '</div>';
    return '<div class="hr"><div class="hr-isi">' + identitas + mapel + '</div>' + kaki(1) + '</div><div class="hr"><div class="hr-isi">' + bawah + '</div>' + kaki(2) + '</div>';
  }
};
function cetakRapor(rombelId, ids, st, tombol) {
  if (tombol) tombol.classList.add('memuat');
  return Promise.all([Q('rapor.cetak', Rapor.q(st, { rombel_id: rombelId, siswa_ids: ids || [] })), Q('config.get', {})]).then(function (h) {
    if (tombol) tombol.classList.remove('memuat');
    var d = h[0], s = h[1].sekolah, c = d.cfg, r = d.rombel;
    var tgl = c.tanggal_rapor ? Fmt.tgl(c.tanggal_rapor) : (s.tanggal_cetak || Fmt.hariIni());
    if (!d.siswa.length) return UI.toast('Tidak ada siswa untuk dicetak.', 'galat');
    Cetak.buka('Rapor ' + r.nama + (d.siswa.length === 1 ? ' ' + d.siswa[0].nama : ''), '<style>' + CetakRapor.css + '</style>' + d.siswa.map(function (b) { return CetakRapor.halaman(b, d, s, tgl); }).join(''));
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
        { k: 'slm_bawaan', label: 'Jumlah SLM bawaan', tipe: 'number', lebar: 'sepertiga' },
        { judul: 'Kokurikuler' },
        { k: 'kokurikuler', label: 'Tampilkan Kokurikuler di rapor (wali kelas dapat mengisi deskripsinya). Bila dimatikan, isian dan kotak Kokurikuler tidak muncul.', tipe: 'check' }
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
  var r = d.rombel, kokur = Kokur.aktif(d.cfg), KOLOM = kokur ? KOLOM_RAPOR_WALI.concat(['kokurikuler']) : KOLOM_RAPOR_WALI;
  var PETUNJUK = Object.assign({}, PETUNJUK_RAPOR_WALI, kokur ? { kokurikuler: [0, 'Deskripsi kokurikuler, maksimal 1000 karakter. Kosong = tidak diubah.'] } : {});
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
      return Impor.templat('Template Kehadiran ' + r.nama + ' S' + d.semester + ' ' + String(d.ta).replace('/', '-') + '.xlsx', 'Kehadiran ' + r.nama, KOLOM, PETUNJUK,
        [{ id: '(otomatis)', nis: '2425001', nisn: '0091234567', nama: 'MARIA GORETI KEWA', sakit: 2, izin: 1, alpha: 0, ekskul_1: 'Pramuka', predikat_1: 'A', keterangan_1: 'Aktif dan disiplin', ekskul_2: 'Paduan Suara', predikat_2: 'B', keterangan_2: '', ekskul_3: '', predikat_3: '', keterangan_3: '', catatan_wali: 'Pertahankan semangat belajarmu dan tingkatkan kedisiplinan.' }],
        d.baris.map(function (s) {
          var o = { id: s.id, nis: s.nis || '', nisn: s.nisn || '', nama: s.nama, sakit: s.sakit, izin: s.izin, alpha: s.alpha, catatan_wali: s.catatan || '' };
          if (kokur) o.kokurikuler = s.kokurikuler || '';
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
        if (kokur) { var kk = String(b.kokurikuler === undefined ? '' : b.kokurikuler).trim(); if (kk.length > 1000) { masalah.push('kokurikuler lebih dari 1000 karakter (dipotong)'); kk = kk.slice(0, 1000); } o.kokurikuler = kk || s.kokurikuler || ''; }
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

/* ========================================================================
   KATROL NILAI — guru mapel (mapelnya), wali kelas (rombelnya), admin (semua).
   Nilai murni tidak pernah ditimpa: katrol diterapkan saat rapor, leger & buku induk dibuat.
   ======================================================================== */
Rapor.katrol = function (nilai, k, kkm) {            // salinan CC.katrolNilai untuk simulasi di layar
  var kosong = function (x) { return x === null || x === undefined || x === '' || isNaN(x); };
  if (!k || k.metode === 'murni') return nilai.slice();
  if (k.metode === 'kkm') return nilai.map(function (x) { return kosong(x) ? x : (x < kkm ? kkm : x); });
  var isi = nilai.filter(function (x) { return !kosong(x); }); if (!isi.length) return nilai.slice();
  var mn = Math.min.apply(null, isi), mx = Math.max.apply(null, isi), b = Number(k.bawah), a = Number(k.atas);
  if (mx <= mn || isNaN(a) || isNaN(b) || a <= b) return nilai.slice();
  return nilai.map(function (x) { if (kosong(x)) return x; var y = b + (x - mn) * (a - b) / (mx - mn); return Math.max(x, Math.min(100, Math.round(y))); });
};
Rapor.namaKatrol = function (k) { return !k || k.metode === 'murni' ? 'Nilai murni' : k.metode === 'kkm' ? 'Angkat KKM' : 'Linear ' + k.bawah + '–' + k.atas; };
var CONTOH_KATROL = [45, 60, 72, 85, 92];
Router.daftar('rapor-katrol', {
  judul: 'Katrol Nilai', kerangka: 'tabel',
  muat: function (st) { return [['rapor.katrol.list', Rapor.q(st, { rombel_id: st.rombel || '' })]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Q('rapor.katrol.list', Rapor.q(st, { rombel_id: st.rombel || '' })).then(function (d) {
      if (ctx.basi()) return;
      var c = d.cfg, kkm = Number(c.kkm);
      st.metode = st.metode || 'kkm'; if (st.bawah === undefined) st.bawah = kkm; if (st.atas === undefined) st.atas = 95;
      st.pilih = st.pilih || {};
      var setelan = function () { return { metode: st.metode, bawah: Number(String(st.bawah).replace(',', '.')), atas: Number(String(st.atas).replace(',', '.')) }; };
      var simulasi = function (m) {
        var k = m === 'linear' ? { metode: 'linear', bawah: setelan().bawah, atas: setelan().atas } : { metode: m }, h = Rapor.katrol(CONTOH_KATROL, k, kkm);
        var info = m === 'linear' ? (k.bawah >= k.atas || isNaN(k.bawah) || isNaN(k.atas) ? '<p class="teks-merah kecil">Target batas bawah harus lebih kecil dari batas atas.</p>' : '<p class="redup kecil">Terendah contoh ' + CONTOH_KATROL[0] + ' → ' + k.bawah + ', tertinggi ' + CONTOH_KATROL[CONTOH_KATROL.length - 1] + ' → ' + k.atas + '. Nilai di tengah naik proporsional, tidak pernah turun.</p>') :
          m === 'kkm' ? '<p class="redup kecil">KKM saat ini ' + kkm + ' (ubah di Pengaturan Rapor).</p>' : '<p class="redup kecil">Nilai rapor sama persis dengan nilai yang diinput guru.</p>';
        return '<div class="sim-katrol"><b>Contoh simulasi</b><div class="sim-baris">' + CONTOH_KATROL.map(function (x, i) { return '<span class="' + (h[i] !== x ? 'naik' : '') + '">' + x + ' → <b>' + h[i] + '</b></span>'; }).join('') + '</div>' + info + '</div>';
      };
      var kartuMetode = function (m, judul, ket, ekstra) {
        return '<label class="opsi-katrol' + (st.metode === m ? ' aktif' : '') + '"><div class="ok-kepala"><input type="radio" name="metode" value="' + m + '"' + (st.metode === m ? ' checked' : '') + '><div><b>' + judul + '</b><small>' + ket + '</small></div></div>' + (ekstra || '') + '<div data-sim="' + m + '">' + simulasi(m) + '</div></label>';
      };
      var pilihRombel = d.admin ? '<select id="f-rombel" class="pilih-kecil"><option value="">Semua rombel</option>' + (Sesi.boot.rombel || []).map(function (r) { return '<option value="' + r.id + '"' + (r.id === st.rombel ? ' selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') + '</select>' : '';
      var h = '<div class="bilah-alat"><div class="kiri">' + pilihRombel + Rapor.pilihTaSem(st, c) + '</div></div>' +
        '<div class="kartu catatan">' + ikon('info') + '<div>Nilai murni guru <b>tidak pernah ditimpa</b>. Katrol hanya dipakai saat rapor, leger, dan buku induk dibuat, jadi bisa dikembalikan ke "Nonaktif" kapan saja. Terendah/tertinggi untuk linear dihitung per mapel per rombel.</div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>1. Pilih metode katrol</h3></div><div class="grid-katrol">' +
        kartuMetode('murni', 'Nonaktif', 'Gunakan nilai murni.') +
        kartuMetode('kkm', 'Angkat KKM', 'Nilai di bawah KKM menjadi KKM, yang lain tetap.') +
        kartuMetode('linear', 'Linear scaling', 'Skala proporsional yang adil antara target bawah dan atas.',
          '<div class="form-grid target-katrol"><label class="fld setengah"><span>Target batas bawah</span><input id="t-bawah" inputmode="decimal" value="' + esc(st.bawah) + '"></label><label class="fld setengah"><span>Target batas atas</span><input id="t-atas" inputmode="decimal" value="' + esc(st.atas) + '"></label></div>') +
        '</div></div>';
      var dipilih = d.pengampu.filter(function (p) { return st.pilih[p.id]; }).length;
      h += '<div class="kartu"><div class="kartu-kepala"><h3>2. Terapkan ke mapel</h3><div class="kanan-kecil"><span class="redup kecil" id="jml-pilih">' + dipilih + ' dipilih</span><button class="btn utama" data-terapkan' + (dipilih ? '' : ' disabled') + '>' + ikon('check') + 'Terapkan ke mapel terpilih</button></div></div>' +
        tabel([{ html: '<input type="checkbox" id="cek-semua" aria-label="Pilih semua">', kelas: 'cek-sel' }, { judul: 'Mapel' }, { judul: 'Rombel' }, { judul: 'Guru' }, { judul: 'Rentang nilai' }, { judul: 'Di bawah KKM', kelas: 'angka' }, { judul: 'Katrol saat ini' }, { judul: '', kelas: 'aksi' }],
          d.pengampu.map(function (p) {
            return '<tr><td class="cek-sel"><input type="checkbox" data-pg="' + p.id + '"' + (st.pilih[p.id] ? ' checked' : '') + '></td><td><b>' + esc(p.mapel) + '</b><small class="blok redup">' + p.terisi + '/' + p.siswa + ' siswa bernilai</small></td><td>' + esc(p.rombel) + '</td><td>' + esc(p.guru || '-') + '</td>' +
              '<td>' + (p.min === null ? '<span class="redup">Belum ada nilai</span>' : Rapor.fmt(p.min) + ' – ' + Rapor.fmt(p.max)) + '</td><td class="angka">' + (p.bawahKkm ? '<span class="teks-merah">' + p.bawahKkm + '</span>' : '0') + '</td>' +
              '<td>' + UI.lencana(Rapor.namaKatrol(p.katrol), p.katrol.metode === 'murni' ? 'abu' : 'hijau') + (p.katrol.metode !== 'murni' && p.katrol.oleh ? '<small class="blok redup">' + esc(p.katrol.oleh) + (p.naik ? ' · ' + p.naik + ' siswa naik' : '') + '</small>' : '') + '</td>' +
              '<td class="aksi"><button class="btn sekunder kecil" data-coba="' + p.id + '"' + (p.min === null ? ' disabled' : '') + '>' + ikon('eye') + 'Coba dengan data asli</button></td></tr>';
          }), 'Tidak ada mapel yang bisa Anda katrol pada semester ini.') + '</div>';
      ctx.el.innerHTML = h;
      Rapor.pasangTaSem(ctx);
      var segarSim = function () { ['murni', 'kkm', 'linear'].forEach(function (m) { var el = $('[data-sim="' + m + '"]', ctx.el); if (el) el.innerHTML = simulasi(m); }); };
      var segarPilih = function () { var n = Object.keys(st.pilih).filter(function (k) { return st.pilih[k]; }).length; $('#jml-pilih', ctx.el).textContent = n + ' dipilih'; $('[data-terapkan]', ctx.el).disabled = !n; };
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel = s.value; st.pilih = {}; Router.muatUlang(); });
      ctx.on('change', 'input[name=metode]', function (e, r) { st.metode = r.value; $$('.opsi-katrol', ctx.el).forEach(function (o) { o.classList.toggle('aktif', $('input[name=metode]', o).checked); }); });
      ctx.on('input', '#t-bawah', function (e, i) { st.bawah = i.value; segarSim(); });
      ctx.on('input', '#t-atas', function (e, i) { st.atas = i.value; segarSim(); });
      ctx.on('change', '[data-pg]', function (e, i) { st.pilih[i.dataset.pg] = i.checked; segarPilih(); });
      ctx.on('change', '#cek-semua', function (e, i) { $$('[data-pg]', ctx.el).forEach(function (x) { x.checked = i.checked; st.pilih[x.dataset.pg] = i.checked; }); segarPilih(); });
      ctx.on('click', '[data-coba]', function (e, b) { cobaKatrol(b.dataset.coba, setelan(), kkm, c); });
      ctx.on('click', '[data-terapkan]', function (e, b) {
        var ids = d.pengampu.filter(function (p) { return st.pilih[p.id]; }).map(function (p) { return p.id; }), k = setelan();
        var ket = k.metode === 'murni' ? 'dikembalikan ke <b>nilai murni</b>' : k.metode === 'kkm' ? 'memakai <b>Angkat KKM (' + kkm + ')</b>' : 'memakai <b>Linear scaling ' + esc(st.bawah) + '–' + esc(st.atas) + '</b>';
        UI.konfirmasi('Terapkan katrol', ids.length + ' mapel-kelas akan ' + ket + '. Rapor, leger, dan buku induk langsung memakai hasilnya. Nilai murni guru tetap tersimpan.', 'Terapkan').then(function (ya) {
          if (!ya) return;
          b.disabled = true; b.classList.add('memuat');
          simpanLalu('rapor.katrol.simpan', { ids: ids, metode: k.metode, bawah: st.bawah, atas: st.atas }, 'rapor-katrol', [['rapor.leger', Rapor.q(st, { rombel_id: '' })]])
            .then(function (r) { st.pilih = {}; UI.toast('Katrol diterapkan ke ' + r.jumlah + ' mapel-kelas.'); Router.muatUlang(); }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
        });
      });
    });
  }
});
function cobaKatrol(id, k, kkm, c) {
  return Q('rapor.katrol.data', { id: id }).then(function (d) {
    var v = d.siswa.map(function (s) { return s.na; }), h = Rapor.katrol(v, k, kkm), naik = h.filter(function (x, i) { return x !== v[i]; }).length;
    var rata = function (a) { var x = a.filter(function (y) { return y !== null; }); return x.length ? Math.round(x.reduce(function (p, q) { return p + q; }, 0) / x.length * 100) / 100 : null; };
    var tuntas = function (a) { return a.filter(function (y) { return y !== null && y >= kkm; }).length; };
    return UI.modal({ judul: 'Simulasi ' + Rapor.namaKatrol(k) + ' · ' + d.pengampu.mapel + ' ' + d.pengampu.rombel, lebar: 'lebar',
      isi: '<div class="ringkas-impor"><span class="lencana biru">' + esc(Rapor.namaKatrol(k)) + '</span><b>' + naik + ' dari ' + v.filter(function (x) { return x !== null; }).length + ' siswa naik</b><span>Rata-rata ' + Rapor.fmt(rata(v)) + ' → <b>' + Rapor.fmt(rata(h)) + '</b></span><span>Tuntas KKM ' + tuntas(v) + ' → <b>' + tuntas(h) + '</b></span></div>' +
        tabel([{ judul: 'No' }, { judul: 'Nama' }, { judul: 'Nilai murni', kelas: 'angka' }, { judul: 'Sesudah katrol', kelas: 'angka' }, { judul: 'Predikat' }], d.siswa.map(function (s, i) {
          return '<tr><td class="redup">' + (i + 1) + '</td><td>' + esc(s.nama) + '</td><td class="angka' + (v[i] !== null && v[i] < kkm ? ' bawah-kkm' : '') + '">' + (v[i] === null ? '–' : Rapor.fmt(v[i])) + '</td><td class="angka"><b class="' + (h[i] !== v[i] ? 'teks-hijau' : '') + '">' + (h[i] === null ? '–' : Rapor.fmt(h[i])) + '</b></td><td>' + (h[i] === null ? '' : UI.lencana(Rapor.predikat(h[i], c), Rapor.warnaPredikat(h[i], c))) + '</td></tr>';
        })) + '<p class="redup kecil">Ini hanya simulasi. Klik "Terapkan ke mapel terpilih" di halaman Katrol untuk memakainya.</p>',
      tombol: [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }] });
  }, UI.galat);
}

/* ========================================================================
   PELENGKAP RAPOR (sesuai Template Pelengkap Rapor): sampul, identitas sekolah,
   identitas peserta didik, keterangan pindah keluar & masuk
   ======================================================================== */
var CetakPelengkap = {
  HAL: [['sampul', 'Sampul (logo Pemda & sekolah, nama, NISN/NIS)'], ['sekolah', 'Identitas sekolah'], ['siswa', 'Identitas peserta didik + pas foto'], ['keluar', 'Keterangan pindah sekolah (keluar)'], ['masuk', 'Keterangan pindah sekolah (masuk)']],
  css: '@page{size:A4 portrait;margin:18mm 20mm}body{font-family:"DejaVu Sans",Arial,Helvetica,sans-serif;font-size:10.5pt}.pl{page-break-after:always}.pl:last-child{page-break-after:auto}' +
    '.sampul{text-align:center;display:flex;flex-direction:column;align-items:center;min-height:255mm}.sampul .lg{height:46mm;margin:4mm 0 8mm}.sampul .lg img{height:46mm;max-width:70mm;object-fit:contain}' +
    '.sampul h1{font-size:21pt;margin:0;line-height:1.5}.sampul .lbl{font-size:14pt;font-weight:bold;margin:10mm 0 3mm}.sampul .kotak-n{border:1px solid #000;width:120mm;padding:2.5mm;font-size:14pt;font-weight:bold}' +
    '.sampul .kem{margin-top:auto;font-size:17pt;font-weight:bold;line-height:1.9}' +
    '.jd{text-align:center;font-weight:bold;font-size:13pt;margin:0 0 10mm}.jd2{font-size:12pt}.isi-s{width:100%;margin-left:8mm;border-collapse:collapse}.isi-s td{border:0;padding:2.2mm 1mm;font-size:10.5pt;vertical-align:top}' +
    '.idp{width:100%;border-collapse:collapse}.idp td{border:0;padding:1.3mm 1mm;font-size:10pt;vertical-align:top}.idp .no{width:9mm}.idp .lb{width:62mm}.idp .tt{width:4mm}' +
    '.bawah-id{display:flex;justify-content:center;gap:16mm;margin-top:8mm;align-items:flex-start}.foto-p{width:30mm;height:40mm;background:#a8a8a8;display:flex;align-items:flex-end;justify-content:center;overflow:hidden}.foto-p img{width:100%;height:100%;object-fit:cover}.foto-p svg{width:26mm;height:34mm}' +
    '.ttd-p{font-size:10pt;line-height:1.35}.ttd-p .rg{height:18mm}.ttd-p .nm{font-weight:bold;text-decoration:underline}' +
    '.np{margin:0 0 6mm;font-size:10pt}.tp{width:100%;border-collapse:collapse}.tp th,.tp td{border:1px solid #000;font-size:10pt;vertical-align:top;padding:2mm}.tp th{background:#eef1fa;text-align:center}' +
    '.blk-ttd{font-size:9.5pt;line-height:1.6}.blk-ttd .gs{border-bottom:1px dotted #000;height:12mm}.masuk td{border-top:1px solid #000}.masuk .dl{border-bottom:1px solid #000;display:inline-block;width:42mm;height:4mm}',
  pilih: function (rombelId, ids, tombol) {
    var simpan = {}; try { simpan = JSON.parse(localStorage.getItem('aksara_pelengkap') || '{}'); } catch (e) { }
    return UI.modal({ judul: 'Cetak pelengkap rapor', isi: '<p class="teks">' + (ids && ids.length === 1 ? 'Untuk 1 siswa.' : 'Untuk semua siswa aktif di rombel ini.') + ' Pilih halaman yang dicetak:</p>' +
      '<div class="form-grid">' + CetakPelengkap.HAL.map(function (x) { return '<label class="cek penuh"><input type="checkbox" name="' + x[0] + '"' + (simpan[x[0]] === false ? '' : ' checked') + '> <span>' + x[1] + '</span></label>'; }).join('') + '</div>' +
      '<p class="redup kecil">Logo Pemda, NSS/NDS, dan data jenjang diatur di Profil Sekolah. Data siswa yang kosong dicetak kosong seperti template.</p>',
      tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: ikon('print') + 'Cetak', kelas: 'utama', aksi: function (el) {
        var v = Form.baca(el); try { localStorage.setItem('aksara_pelengkap', JSON.stringify(v)); } catch (e) { }
        if (!CetakPelengkap.HAL.some(function (x) { return v[x[0]]; })) { UI.toast('Pilih minimal satu halaman.', 'galat'); return false; }
        return Promise.all([Q('laporan.induk', { rombel_id: rombelId, ta: Sesi.boot.ta.aktif, ids: ids || [] }), Q('config.get', {})]).then(function (h) {
          if (!h[0].siswa.length) { UI.toast('Tidak ada siswa untuk dicetak.', 'galat'); return; }
          Cetak.buka('Pelengkap Rapor ' + h[0].rombel.nama, '<style>' + CetakPelengkap.css + '</style>' + h[0].siswa.map(function (x) { return CetakPelengkap.siswa(x, h[0].rombel, h[1].sekolah, v); }).join(''));
          return true;
        });
      } }] });
  },
  tgl: function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] : (s || ''); },
  awalan: function (v, a) { v = String(v || '').trim(); return !v ? '' : new RegExp('^' + a.replace('.', '\\.'), 'i').test(v) ? v : a + ' ' + v; },
  siswa: function (x, r, s, v) {
    var P = CetakPelengkap, out = '', jenjang = s.jenjang || 'SEKOLAH MENENGAH ATAS', singkat = s.jenjang_singkat || 'SMA';
    var siluet = '<svg viewBox="0 0 60 80"><circle cx="30" cy="27" r="13" fill="#fff" opacity=".9"/><path d="M4 80c2-20 12-28 26-28s24 8 26 28z" fill="#fff" opacity=".9"/></svg>';
    if (v.sampul) out += '<div class="pl sampul"><div class="lg">' + (s.logo_pemda ? '<img src="' + esc(s.logo_pemda) + '" alt="">' : '') + '</div><h1>' + esc(jenjang) + '</h1><h1>( ' + esc(singkat) + ' )</h1>' +
      '<div class="lg" style="margin-top:12mm">' + (s.logo ? '<img src="' + esc(s.logo) + '" alt="">' : '') + '</div>' +
      '<div class="lbl">Nama Peserta Didik</div><div class="kotak-n">' + esc(String(x.nama || '').toUpperCase()) + '</div>' +
      '<div class="lbl">NISN / NIS</div><div class="kotak-n">' + esc((x.nisn || '-') + ' / ' + (x.nis || '-')) + '</div>' +
      '<div class="kem">' + esc(s.kementerian || 'KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH') + '<br>REPUBLIK INDONESIA</div></div>';
    if (v.sekolah) {
      var bs = function (l, val) { return '<tr><td style="width:42mm">' + l + '</td><td style="width:5mm">:</td><td>' + esc(val || '') + '</td></tr>'; };
      out += '<div class="pl"><div class="jd jd2">' + esc(jenjang) + '<br>( ' + esc(singkat) + ' )</div><table class="isi-s">' +
        bs('Nama Sekolah', s.nama) + bs('NPSN', s.npsn) + bs('NIS/NSS/NDS', s.nss) + bs('Alamat Sekolah', [s.alamat, s.kecamatan && ('Kecamatan ' + String(s.kecamatan).replace(/^Kec(amatan|\.)\s*/i, ''))].filter(Boolean).join('- ')) +
        bs('Kelurahan / Desa', s.desa) + bs('Kecamatan', P.awalan(s.kecamatan, 'Kec.')) + bs('Kota/Kabupaten', P.awalan(s.kota, 'Kab.')) + bs('Provinsi', P.awalan(s.provinsi, 'Prov.')) +
        bs('Website', s.website) + bs('E-mail', s.email) + '</table></div>';
    }
    if (v.siswa) {
      var it = function (no, l, val, sub) { return '<tr><td class="no">' + (no ? no + '.' : '') + '</td><td class="lb">' + (sub ? '&nbsp;&nbsp;' : '') + l + '</td><td class="tt">' + (val === null ? '' : ':') + '</td><td>' + (val === null ? '' : esc(val || '')) + '</td></tr>'; };
      out += '<div class="pl"><div class="jd">IDENTITAS PESERTA DIDIK</div><table class="idp">' +
        it(1, 'Nama Lengkap Peserta Didik', String(x.nama || '').toUpperCase()) + it(2, 'Nomor Induk/NISN', (x.nis || '-') + ' / ' + (x.nisn || '-')) +
        it(3, 'Tempat ,Tanggal Lahir', [String(x.tempat_lahir || '').toUpperCase(), P.tgl(x.tgl_lahir).replace(/^0/, '')].filter(Boolean).join(', ')) +
        it(4, 'Jenis Kelamin', x.jk === 'L' ? 'Laki-laki' : x.jk === 'P' ? 'Perempuan' : '') + it(5, 'Agama', x.agama) + it(6, 'Status dalam Keluarga', x.status_keluarga) + it(7, 'Anak ke', x.anak_ke) +
        it(8, 'Alamat Peserta Didik', x.alamat) + it(9, 'Nomor Telepon Rumah', x.telp_rumah) + it(10, 'Sekolah Asal', String(x.asal_sekolah || '').toUpperCase()) +
        it(11, 'Diterima di sekolah ini', '') + it('', 'Di kelas', x.kelas_diterima) + it('', 'Pada tanggal', P.tgl(x.tgl_masuk)) +
        it(12, 'Nama Orang Tua', null) + it('', 'a. Ayah', String(x.nama_ayah || '').toUpperCase()) + it('', 'b. Ibu', String(x.nama_ibu || '').toUpperCase()) +
        it(13, 'Alamat Orang Tua', x.alamat_ortu) + it('', 'Nomor Telepon Rumah', x.telp_ortu) +
        it(14, 'Pekerjaan Orang Tua :', null) + it('', 'a. Ayah', x.kerja_ayah) + it('', 'b. Ibu', x.kerja_ibu) +
        it(15, 'Nama Wali Siswa', x.nama_wali) + it(16, 'Alamat Wali Peserta Didik', x.alamat_wali) + it('', 'Nomor Telepon Rumah', x.telp_wali) + it(17, 'Pekerjaan Wali Peserta Didik', x.kerja_wali) + '</table>' +
        '<div class="bawah-id"><div class="foto-p">' + (x.foto ? '<img src="' + esc(x.foto) + '" alt="">' : siluet) + '</div><div class="ttd-p"><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(P.tgl(x.tgl_masuk) || '....................') + '</div><div>' + esc(s.kepsek_jabatan || 'Kepala Sekolah') + '</div><div class="rg"></div>' +
        '<div class="nm">' + esc(s.kepsek_nama || '') + '</div><div><b>NIP. ' + esc(s.kepsek_nip || '') + '</b></div></div></div></div>';
    }
    var nama = '<p class="np">Nama Peserta Didik &nbsp;&nbsp;: &nbsp;' + esc(x.nama || '...................................................') + '</p>';
    if (v.keluar) {
      var sel = '<td><div class="blk-ttd">.............................,...........<br>Kepala Sekolah,<div class="gs"></div>NIP.<br>Orang Tua/Wali,<div class="gs"></div></div></td>';
      out += '<div class="pl"><div class="jd">KETERANGAN PINDAH SEKOLAH</div>' + nama + '<table class="tp"><thead><tr><th colspan="4">KELUAR</th></tr><tr><th style="width:18%">Tanggal</th><th style="width:15%">Kelas yang ditinggalkan</th><th style="width:27%">Sebab-sebab Keluar atau Atas Permintaan (Tertulis)</th><th>Tanda Tangan Kepala Sekolah, Stempel Sekolah, dan Tanda Tangan Orang Tua/Wali</th></tr></thead><tbody>' +
        [1, 2, 3].map(function () { return '<tr style="height:62mm"><td></td><td></td><td></td>' + sel + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    if (v.masuk) {
      var dl = '<span class="dl"></span>', blok = '<tr class="masuk"><td style="width:8%;text-align:center;line-height:2.1">1.<br>2.<br>3.<br>4.<br><br><br>5.</td><td style="width:32%;line-height:2.1">Nama Siswa<br>Nomor Induk<br>Nama Sekolah<br>Masuk di Sekolah ini:<br>a. Tanggal<br>b. Di Kelas<br>Tahun Ajaran</td>' +
        '<td style="width:30%;line-height:2.1">' + dl + '<br>' + dl + '<br>' + dl + '<br><br>' + dl + '<br>' + dl + '<br>' + dl + '</td><td style="line-height:2.1">.............................,...........<br>Kepala Sekolah,<br><br><br>.............................,...........<br>NIP.</td></tr>';
      out += '<div class="pl"><div class="jd">KETERANGAN PINDAH SEKOLAH</div>' + nama + '<table class="tp"><thead><tr><th style="width:8%">NO</th><th colspan="3">MASUK</th></tr></thead><tbody>' + blok + blok + blok + '</tbody></table></div>';
    }
    return out;
  }
};

/* ========================================================================
   IMPOR NILAI MAPEL (v2.5): template per rombel + mapel berisi NIS & nama siswa,
   pratinjau menandai baris bermasalah. Sel kosong = nilai lama tidak berubah.
   ======================================================================== */
function imporNilaiMapel(ctx, pg, d, data, n) {
  var st = ctx.st, MAKS_SLM = 30;
  var kolomNilai = function (jml) { var k = []; for (var j = 1; j <= jml; j++) k.push('S' + j, 'TGS' + j); return k.concat(['ASTS', 'ASAS']); };
  var normNama = function (v) { return String(v || '').trim().toLowerCase().replace(/\s+/g, ' '); };
  var cari = function (b) {
    var nis = String(b.nis || '').trim(), nm = normNama(b.nama);
    return (nis && data.filter(function (s) { return String(s.nis || '') === nis; })[0]) || (nm && data.filter(function (s) { return normNama(s.nama) === nm; })[0]) || null;
  };
  return Impor.buka({
    judul: 'Impor Nilai · ' + pg.mapel + ' · ' + pg.rombel,
    ket: 'Template berisi ' + data.length + ' siswa ' + esc(pg.rombel) + ' (NIS & nama) beserta nilai yang sudah ada, untuk ' + n + ' SLM.',
    isiKet: 'Isi kolom <b>S1, TGS1, …, ASTS, ASAS</b> dengan angka 0–100 (koma atau titik). Jangan ubah kolom NIS. Sel yang dikosongkan tidak mengubah nilai lama. Butuh SLM lebih banyak? Tambahkan kolom S' + (n + 1) + ' & TGS' + (n + 1) + ', jumlah SLM ikut naik otomatis.',
    unduhTemplat: function () {
      var kol = ['no', 'nis', 'nama'].concat(kolomNilai(n)), petunjuk = { no: [0, 'Nomor urut (boleh dibiarkan).'], nis: [1, 'NIS siswa. Dipakai untuk mencocokkan; jangan diubah.'], nama: [1, 'Nama siswa (dipakai bila NIS kosong).'],
        ASTS: [0, 'Asesmen Sumatif Tengah Semester, 0–100.'], ASAS: [0, 'Asesmen Sumatif Akhir Semester, 0–100.'] };
      for (var j = 1; j <= n; j++) { petunjuk['S' + j] = [0, 'Sumatif lingkup materi ' + j + ', 0–100.']; petunjuk['TGS' + j] = [0, 'Nilai tugas lingkup materi ' + j + ', 0–100.']; }
      var contoh = { no: 1, nis: '2425001', nama: 'MARIA GORETI KEWA', ASTS: 80, ASAS: 85 }; for (j = 1; j <= n; j++) { contoh['S' + j] = 78 + j; contoh['TGS' + j] = 84; }
      var isi = data.map(function (s, i) {
        var o = { no: i + 1, nis: s.nis || '', nama: s.nama };
        s.slm.forEach(function (x, j) { o['S' + (j + 1)] = Rapor.angka(x.s); o['TGS' + (j + 1)] = Rapor.angka(x.tgs); });
        o.ASTS = Rapor.angka(s.asts); o.ASAS = Rapor.angka(s.asas);
        Object.keys(o).forEach(function (k) { if (o[k] === null || (typeof o[k] === 'number' && isNaN(o[k]))) o[k] = ''; });
        return o;
      });
      return Lib.unduhExcel('Template Nilai ' + pg.mapel + ' ' + pg.rombel + ' S' + pg.semester + ' ' + String(pg.ta).replace('/', '-') + '.xlsx', [
        { nama: 'Nilai ' + pg.rombel, lebar: [5, 12, 34].concat(kolomNilai(n).map(function () { return 7; })), baris: isi },
        { nama: 'Petunjuk', lebar: [10, 8, 60, 20], baris: kol.map(function (k) { var p = petunjuk[k] || [0, '']; return { Kolom: k, Wajib: p[0] ? 'Ya' : '', Keterangan: p[1], Contoh: contoh[k] === undefined ? '' : contoh[k] }; }) },
        { nama: 'Contoh', baris: [contoh] }
      ]);
    },
    olah: function (aoa) {
      var h = -1;
      for (var i = 0; i < Math.min(aoa.length, 10); i++) { if (aoa[i].some(function (x) { return String(x).trim().toLowerCase() === 'nama'; })) { h = i; break; } }
      if (h < 0) throw new Error('Kolom "nama" tidak ditemukan. Gunakan template dari tombol Unduh template Excel.');
      var head = aoa[h].map(function (x) { return String(x).trim().toUpperCase().replace(/\s+/g, ''); }), kolom = {}, jmlSlm = 0;
      head.forEach(function (k, j) { if (k && kolom[k] === undefined) kolom[k] = j; var m = /^(S|TGS)(\d+)$/.exec(k); if (m) jmlSlm = Math.max(jmlSlm, +m[2]); });
      if (kolom.NAMA === undefined) throw new Error('Kolom "nama" tidak ditemukan.');
      if (jmlSlm > MAKS_SLM) throw new Error('Maksimal ' + MAKS_SLM + ' SLM.');
      var baruN = Math.max(n, jmlSlm), ambil = function (r, k) { var j = kolom[k]; return j === undefined ? '' : String(r[j] === undefined ? '' : r[j]).trim(); };
      var sudah = {}, tidak = 0, bermasalah = 0, cocokN = 0, terisi = 0, hasil = [];
      aoa.slice(h + 1).forEach(function (r, i) {
        var b = { nis: ambil(r, 'NIS'), nama: ambil(r, 'NAMA') };
        if (!b.nama && !b.nis) return;
        var s = cari(b), masalah = [], nilai = {};
        if (!s) { tidak++; hasil.push({ b: b, baris: h + i + 2, st: 'tidak' }); return; }
        if (sudah[s.id]) masalah.push('siswa muncul dua kali');
        sudah[s.id] = 1;
        kolomNilai(baruN).forEach(function (k) {
          var v = ambil(r, k); if (v === '') return;
          var x = Rapor.angka(v);
          if (x === null) return;
          if (isNaN(x)) { masalah.push(k + ' "' + v + '" bukan 0–100'); return; }
          nilai[k] = x; terisi++;
        });
        if (masalah.length) bermasalah++; else cocokN++;
        hasil.push({ b: b, s: s, nilai: nilai, masalah: masalah, baris: h + i + 2 });
      });
      var siap = hasil.filter(function (x) { return x.s && !x.masalah.length; });
      hasil.sort(function (a, b) { var m = function (x) { return x.st === 'tidak' || x.masalah.length ? 0 : 1; }; return m(a) - m(b) || a.baris - b.baris; });   // baris bermasalah di atas
      var kolT = kolomNilai(baruN);
      var html = '<div class="ringkas-impor"><span class="lencana biru">' + esc(pg.mapel) + ' · ' + esc(pg.rombel) + '</span><b>' + cocokN + ' siswa siap</b>' +
        (bermasalah ? '<span class="lencana kuning">' + bermasalah + ' baris bermasalah (dilewati)</span>' : '') + (tidak ? '<span class="lencana merah">' + tidak + ' tidak ditemukan</span>' : '') +
        (baruN > n ? '<span class="lencana ungu">Jumlah SLM naik ' + n + ' → ' + baruN + '</span>' : '') + '</div>' +
        '<div class="tabel-wrap pratinjau-nilai"><table class="tabel"><thead><tr><th>Baris</th><th>Nama</th>' + kolT.map(function (k) { return '<th class="angka">' + k + '</th>'; }).join('') + '<th>Status</th></tr></thead><tbody>' +
        hasil.map(function (x) {
          if (x.st === 'tidak') return '<tr class="baris-salah"><td>' + x.baris + '</td><td>' + esc(x.b.nama || x.b.nis) + '</td><td colspan="' + kolT.length + '" class="redup">NIS/nama tidak ada di ' + esc(pg.rombel) + '</td><td>' + UI.lencana('Dilewati', 'merah') + '</td></tr>';
          return '<tr class="' + (x.masalah.length ? 'baris-salah' : '') + '"><td>' + x.baris + '</td><td><b>' + esc(x.s.nama) + '</b></td>' + kolT.map(function (k) { return '<td class="angka">' + (x.nilai[k] === undefined ? '<span class="redup">·</span>' : Rapor.fmt(x.nilai[k])) + '</td>'; }).join('') +
            '<td>' + (x.masalah.length ? UI.lencana(x.masalah[0] + (x.masalah.length > 1 ? ' +' + (x.masalah.length - 1) : ''), 'kuning') : UI.lencana('Siap', 'hijau')) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="redup kecil">Titik (·) = sel kosong, nilai lama dipertahankan. ' + terisi + ' nilai akan ditulis.</p>';
      return { html: html, jumlah: siap.length, kirim: function () {
        var gabung = data.map(function (s) {
          var o = { siswa_id: s.id, slm: [], asts: s.asts, asas: s.asas };
          for (var j = 0; j < baruN; j++) { var x = s.slm[j] || { s: '', tgs: '' }; o.slm.push({ s: x.s, tgs: x.tgs }); }
          return o;
        }), peta = {};
        gabung.forEach(function (o) { peta[o.siswa_id] = o; });
        siap.forEach(function (x) {
          var o = peta[x.s.id];
          Object.keys(x.nilai).forEach(function (k) {
            var v = String(x.nilai[k]), m = /^(S|TGS)(\d+)$/.exec(k);
            if (k === 'ASTS') o.asts = v; else if (k === 'ASAS') o.asas = v; else o.slm[+m[2] - 1][m[1] === 'S' ? 's' : 'tgs'] = v;
          });
        });
        var naik = baruN > n ? simpanLalu('rapor.pengampu.slm', { id: pg.id, jumlah_slm: baruN }, 'rapor-nilai') : Promise.resolve();
        return naik.then(function () {
          return simpanLalu('rapor.nilai.simpan', { id: pg.id, baris: gabung }, 'rapor-nilai', [['rapor.pengampu.list', Rapor.q(st)], ['rapor.dasbor', Rapor.q(st)]]);
        }).then(function (r) {
          delete st.draf; Router.muatUlang();
          return 'Nilai ' + siap.length + ' siswa diimpor' + (bermasalah + tidak ? ', ' + (bermasalah + tidak) + ' baris dilewati.' : '.');
        });
      } };
    }
  });
}
