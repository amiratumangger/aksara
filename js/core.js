/* ==========================================================================
   AKSARA — Inti frontend: API, lapisan data SWR, sesi, router instan, UI.
   Tanpa framework & tanpa CDN (kecuali SheetJS yang dimuat saat impor/ekspor).
   ========================================================================== */
var CFG = window.CONFIG || {};
var DEMO = !CFG.GAS_API_URL;
var VERSI_FE = '2.5.0';

/* ---------- Utilitas ---------- */
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) { return s === null || s === undefined ? '' : String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function hashData(d) { var s = JSON.stringify(d) || '', h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var Fmt = {
  rp: function (n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); },
  /* Rupiah ringkas untuk kartu angka: Rp 950 rb, Rp 1,55 jt, Rp 2,3 M */
  rpRingkas: function (n) {
    n = Number(n || 0); var a = Math.abs(n), f = function (x, d) { return x.toLocaleString('id-ID', { maximumFractionDigits: d }); };
    if (a >= 1e9) return 'Rp ' + f(n / 1e9, 2) + ' M';
    if (a >= 1e6) return 'Rp ' + f(n / 1e6, 2) + ' jt';
    if (a >= 1e4) return 'Rp ' + f(n / 1e3, 0) + ' rb';
    return Fmt.rp(n);
  },
  angka: function (n) { return Number(n || 0).toLocaleString('id-ID'); },
  tgl: function (s) { if (!s) return '-'; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] : s; },
  tglPendek: function (s) { if (!s) return '-'; var m = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(s); return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1].slice(0, 3) + ' ' + m[1] + (m[4] || '') : s; },
  hariIni: function () { var d = new Date(); return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }
};

/* ---------- Ikon SVG inline ---------- */
var IKON = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  user: 'M20 21v-1.5a4.5 4.5 0 0 0-4.5-4.5h-7A4.5 4.5 0 0 0 4 19.5V21M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  print: 'M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M6 14h12v7H6z',
  cash: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 9v.01M18 15v.01',
  ledger: 'M4 4h16v16H4zM4 9h16M9 9v11',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0',
  tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5v.01',
  library: 'M4 3h4v18H4zM10 3h4v18h-4zM16 4l4 1-3 16-4-1z',
  card: 'M2 5h20v14H2zM2 10h20M6 15h4',
  school: 'M12 3 2 8l10 5 10-5zM6 10v6c0 1.5 2.7 3 6 3s6-1.5 6-3v-6M22 8v6',
  grid: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  shield: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  logout: 'M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4M16 17l5-5-5-5M21 12H9',
  menu: 'M3 6h18M3 12h18M3 18h18',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  x: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12l5 5 9-10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M21 21l-4.5-4.5',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  download: 'M12 4v12M7 11l5 5 5-5M4 16v4h16v-4',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  key: 'M14.5 9.5a4.5 4.5 0 1 1-1.3-3.2M13 11l8 8M18 16l2-2M16 14l2-2',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 16v-5M12 8v.01',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 7v5l3 2',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  file: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5',
  chevron: 'M9 6l6 6-6 6',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4',
  unlock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.5-2',
  bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2',
  phone: 'M7 2h10v20H7zM11 18h2',
  award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12M8.2 13.9 7 22l5-3 5 3-1.2-8.1'
};
function ikon(n, kelas) { return '<svg class="ik ' + (kelas || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (IKON[n] || IKON.info) + '"/></svg>'; }

/* ---------- Bilah progres ---------- */
var Muat = {
  n: 0, t: null,
  mulai: function () { this.n++; var b = $('#progres'); if (!b) return; clearTimeout(this.t); this.t = setTimeout(function () { b.className = 'jalan'; }, 120); },
  selesai: function () { this.n = Math.max(0, this.n - 1); if (this.n) return; clearTimeout(this.t); var b = $('#progres'); if (b && b.className) { b.className = 'akhir'; setTimeout(function () { b.className = ''; }, 260); } }
};

/* ---------- Klien API (POST text/plain → tanpa preflight CORS) ---------- */
var BACA = {};
function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot dash.data config.get rombel.list user.list audit.list backup.json');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch' && !o.tanpaInval) Data.setelahTulis(o.sesudah, res.sesudah);
      if (res.nq && action !== 'notif.kuras') API.kurasNanti();      // ada pesan WA baru di antrean → kirim di latar
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
    var jalan = DEMO ? Demo.post(req, o) : this._fetch(req, o);
    return jalan.then(function (res) {
      self.putus = false; Shell.statusJaringan(false);
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      return res;
    }, function (err) {
      if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      self.putus = true; Shell.statusJaringan(true);                 // TULIS tidak pernah diulang saat jaringan putus
      throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server.');
    });
  },
  _fetch: function (req, o) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    return fetch(CFG.GAS_API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Anyone".'); } },
        function (e) { clearTimeout(batas); throw e; });
  },
  /* Antrean WA: minta server mengirim pesan teratas tanpa menahan layar (sisanya oleh pemicu 1 menit) */
  kurasNanti: debounce(function () { API.panggil('notif.kuras', {}, { diam: true, tanpaInval: true }).catch(function () { }); }, 600),
  hangatkan: function (lingkup) {
    if (DEMO) return;
    try {
      var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return;
      sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { });
    } catch (e) { }
  }
};

/* ---------- Lapisan data: SWR + dedupe + epoch + batcher + prefetch + simpan sesi ---------- */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) {
      if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
      return Promise.resolve(e.d);
    }
    if (o.paksa) { p = Object.assign({}, p || {}, { _fresh: true }); }
    return this._jaringan(a, p, k, false);
  },
  punya: function (a, p) { var e = this.c[this.kunci(a, p)]; return !!(e && !e.tulis); },
  _jaringan: function (a, p, k, latar) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pr = this._antre(a, p, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    this.simpanSesi();
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.dipakai = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if ((!self.c[k] || self.c[k].tulis) && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesiSekarang: function () {
    try {
      var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { if (!Data.c[k].tulis) o[k] = Data.c[k]; });
      if (Sesi.uid) sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o));
    } catch (e) { }
  },
  simpanSesi: debounce(function () { Data.simpanSesiSekarang(); }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* ---------- Sesi ---------- */
var Sesi = {
  uid: '', boot: null, KT: 'aksara_token', KU: 'aksara_uid',
  muat: function () { try { API.token = localStorage.getItem(this.KT) || ''; this.uid = localStorage.getItem(this.KU) || ''; } catch (e) { } return !!API.token; },
  simpan: function (token, me) { API.token = token; this.uid = me.id; try { localStorage.setItem(this.KT, token); localStorage.setItem(this.KU, me.id); } catch (e) { } },
  simpanToken: function (t) { API.token = t; try { localStorage.setItem(this.KT, t); } catch (e) { } },
  hapus: function () {
    Data.hapusSemua();
    try { sessionStorage.removeItem('boot_' + this.uid); localStorage.removeItem(this.KT); localStorage.removeItem(this.KU); } catch (e) { }
    API.token = ''; this.uid = ''; this.boot = null; HST = {};
  },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
  terapkanBoot: function (b) { this.boot = b; try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } },
  muatBoot: function () { return API.panggil('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
  masuk: function (u, pass) {
    Data.hapusSemua();
    var tujuan = Halaman[Router.parse().id] ? Router.parse().id : Router.halamanAwal(), h = Halaman[tujuan];   // halaman yang akan tampil sesudah login ikut dimuat dalam panggilan yang sama
    var muat = h && h.muat ? h.muat({}) : [];
    return T('auth.login', { username: u, password: pass }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      if (!boot || !boot.ok) return Sesi.muatBoot();
      Sesi.terapkanBoot(boot.data);
      // hasil muat halaman awal langsung mengisi cache → dasbor tampil tanpa panggilan tambahan
      (res.sesudah || []).slice(1).forEach(function (r, i) { var q = muat[i]; if (r && r.ok && q) Data.c[Data.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
      return boot.data;
    });
  },
  /* keluar / sesi habis: alamat kembali ke halaman login awal, filter halaman dikosongkan -> pengguna berikutnya mulai dari Dasbor */
  bersihAlamat: function () { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } Object.keys(HST).forEach(function (k) { delete HST[k]; }); },
  keluar: function () { Sesi.hapus(); Sesi.bersihAlamat(); Shell.layarLogin(); },
  berakhir: function (pesan) { if (!API.token) return; Sesi.hapus(); Sesi.bersihAlamat(); Shell.layarLogin(); UI.toast(pesan || 'Sesi berakhir. Silakan masuk lagi.', 'galat'); }
};

/* ---------- Router instan ---------- */
var Halaman = {};
var HST = {};                                   // state filter per halaman (bertahan saat pindah menu)
var Router = {
  seq: 0, aktif: null, ctxAktif: null,
  daftar: function (id, def) { Halaman[id] = def; },
  parse: function () {
    var h = location.hash.replace(/^#\/?/, ''), bag = h.split('?'), q = {};
    (bag[1] || '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return { id: bag[0] || '', q: q };
  },
  halamanAwal: function () { return 'dasbor'; },
  boleh: function (id) { var b = Sesi.boot; return !!(b && b.menu.some(function (m) { return m.id === id; })); },
  tampilkan: function (diam) {
    var r = this.parse(), id = r.id;
    if (!Halaman[id] || !this.boleh(id)) { id = this.halamanAwal(); if (r.id !== id) { history.replaceState(null, '', '#/' + id); } }
    var def = Halaman[id], seq = ++this.seq, self = this, isi = $('#isi');
    if (!isi) return;
    Shell.tandaiMenu(id);
    document.title = (def.judul || 'AKSARA') + ' · AKSARA';
    $('#judul-hal').textContent = def.judul || '';
    var el = document.createElement('div'); el.className = 'isi-hal'; el.dataset.hal = id;
    var penangan = [];
    var ctx = {
      id: id, q: r.q, el: el, seq: seq,
      basi: function () { return seq !== self.seq; },
      nanti: function (fn) { setTimeout(function () { if (seq === self.seq) fn(); }, 0); },
      on: function (ev, sel, fn) { penangan.push([ev, sel, fn]); },
      st: HST[id] = HST[id] || {}
    };
    var skeleton = null;
    if (!diam) skeleton = setTimeout(function () { if (seq === self.seq) { isi.innerHTML = '<div class="isi-hal">' + UI.kerangka(def.kerangka) + '</div>'; } }, 90);
    else isi.classList.add('meredup');
    var selesai = function () {
      clearTimeout(skeleton);
      if (ctx.basi()) return;
      var gulir = window.scrollY;
      isi.innerHTML = ''; isi.appendChild(el); isi.classList.remove('meredup');
      penangan.forEach(function (h) {
        el.addEventListener(h[0], function (e) { var t = h[1] ? e.target.closest(h[1]) : el; if (t && el.contains(t)) h[2](e, t); });
      });
      if (diam) window.scrollTo(0, gulir); else window.scrollTo(0, 0);
      self.aktif = id; self.ctxAktif = ctx;
      if (def.setelah) def.setelah(ctx);
    };
    Promise.resolve().then(function () { return def.render(ctx); }).then(selesai, function (er) {
      clearTimeout(skeleton); if (ctx.basi()) return;
      el.innerHTML = UI.galatHal(er); selesai();
    });
  },
  segarkanDiam: debounce(function () { if (Router.aktif && !UI.adaModal()) Router.tampilkan(true); }, 120),
  muatUlang: function () { this.tampilkan(true); },
  ke: function (id, q) { var s = '#/' + id + (q ? '?' + Object.keys(q).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&') : ''); if (location.hash === s) this.tampilkan(); else location.hash = s; }
};

/* ---------- UI: toast, modal, form, tabel, kerangka ---------- */
var UI = {
  toast: function (pesan, jenis) {
    var w = $('#toasts'), t = document.createElement('div');
    t.className = 'toast ' + (jenis || 'ok');
    t.innerHTML = ikon(jenis === 'galat' ? 'info' : 'check') + '<span>' + esc(pesan) + '</span>';
    w.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('tampil'); });
    setTimeout(function () { t.classList.remove('tampil'); setTimeout(function () { t.remove(); }, 250); }, jenis === 'galat' ? 5000 : 3000);
  },
  galat: function (er) { UI.toast((er && er.message) || 'Terjadi kesalahan.', 'galat'); },
  adaModal: function () { return !!$('.modal-latar'); },
  /* modal({judul, isi(html), tombol:[{teks, kelas, nilai}], lebar, saatBuka(el)}) → Promise nilai tombol / null */
  modal: function (o) {
    return new Promise(function (selesai) {
      var lat = document.createElement('div'); lat.className = 'modal-latar';
      lat.innerHTML = '<div class="modal ' + (o.lebar || '') + '" role="dialog" aria-modal="true"><div class="modal-kepala"><h3>' + esc(o.judul) + '</h3><button class="btn-ikon" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' +
        (o.tombol ? '<div class="modal-kaki">' + o.tombol.map(function (b, i) { return '<button class="btn ' + (b.kelas || '') + '" data-i="' + i + '">' + b.teks + '</button>'; }).join('') + '</div>' : '') + '</div>';
      document.body.appendChild(lat);
      var el = $('.modal', lat), tutup = function (v) { lat.classList.remove('tampil'); setTimeout(function () { lat.remove(); }, 160); document.removeEventListener('keydown', esc_); selesai(v); };
      var esc_ = function (e) { if (e.key === 'Escape') tutup(null); };
      document.addEventListener('keydown', esc_);
      lat.addEventListener('mousedown', function (e) { if (e.target === lat) tutup(null); });
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-tutup]')) return tutup(null);
        var b = e.target.closest('.modal-kaki [data-i]'); if (!b) return;
        var t = o.tombol[+b.dataset.i];
        if (t.aksi) {                                   // aksi async: tombol menunggu, modal tetap terbuka bila gagal
          b.disabled = true; b.classList.add('memuat');
          Promise.resolve(t.aksi(el)).then(function (v) { if (v !== false) tutup(v === undefined ? t.nilai : v); else { b.disabled = false; b.classList.remove('memuat'); } },
            function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); Form.tandaiGalat(el, er); });
        } else tutup(t.nilai);
      });
      requestAnimationFrame(function () { lat.classList.add('tampil'); var f = $('input:not([type=hidden]),select,textarea', el); if (f) f.focus(); });
      if (o.saatBuka) o.saatBuka(el);
    });
  },
  konfirmasi: function (judul, pesan, teksYa, bahaya) {
    return UI.modal({ judul: judul, isi: '<p class="teks">' + pesan + '</p>', tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: teksYa || 'Ya, lanjutkan', kelas: bahaya ? 'bahaya' : 'utama', nilai: true }] });
  },
  kerangka: function (jenis) {
    var b = function (w, h) { return '<div class="kr" style="width:' + w + ';height:' + h + 'px"></div>'; };
    if (jenis === 'form') return '<div class="kartu">' + b('40%', 18) + b('100%', 38) + b('100%', 38) + b('70%', 38) + '</div>';
    if (jenis === 'dasbor') return '<div class="grid-kpi">' + [1, 2, 3, 4].map(function () { return '<div class="kartu">' + b('50%', 12) + b('40%', 28) + '</div>'; }).join('') + '</div><div class="kartu">' + b('100%', 220) + '</div>';
    return '<div class="kartu">' + b('30%', 18) + [1, 2, 3, 4, 5, 6].map(function () { return b('100%', 34); }).join('') + '</div>';
  },
  galatHal: function (er) {
    return '<div class="kosong">' + ikon('info', 'besar') + '<h3>Gagal memuat halaman</h3><p>' + esc(er && er.message) + '</p><button class="btn utama" onclick="Router.tampilkan()">' + ikon('refresh') + 'Coba lagi</button></div>';
  },
  kosong: function (judul, sub, ik) { return '<div class="kosong">' + ikon(ik || 'info', 'besar') + '<h3>' + esc(judul) + '</h3>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>'; },
  lencana: function (teks, warna) { return '<span class="lencana ' + (warna || '') + '">' + esc(teks) + '</span>'; },
  bacaBerkasGambar: function (file, maksKB) {
    return new Promise(function (ok, gagal) {
      if (!file) return gagal(new Error('Tidak ada berkas.'));
      if (!/^image\//.test(file.type)) return gagal(new Error('Pilih berkas gambar (PNG/JPG).'));
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {                     // perkecil agar ringan (maks 1200 px)
          var s = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var png = file.type === 'image/png', url = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.85);
          if (url.length > (maksKB || 2000) * 1370) return gagal(new Error('Gambar terlalu besar. Maksimal 2 MB.'));
          ok(url);
        };
        img.onerror = function () { gagal(new Error('Gambar tidak bisa dibaca.')); };
        img.src = r.result;
      };
      r.onerror = function () { gagal(new Error('Berkas tidak bisa dibaca.')); };
      r.readAsDataURL(file);
    });
  }
};

/* ---------- Form builder ---------- */
/* field: {k, label, tipe:'text|number|date|select|textarea|password|check', opsi:[[nilai,teks]], wajib, lebar:'penuh|setengah|sepertiga', bantuan, placeholder} */
var Form = {
  html: function (fields, v) {
    v = v || {};
    return '<div class="form-grid">' + fields.map(function (f) {
      if (f.judul) return '<div class="form-judul">' + esc(f.judul) + '</div>';
      var val = v[f.k] === undefined || v[f.k] === null ? (f.bawaan === undefined ? '' : f.bawaan) : v[f.k], inp;
      var atr = ' name="' + f.k + '" id="f-' + f.k + '"' + (f.wajib ? ' required' : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + (f.baca ? ' readonly' : '');
      if (f.tipe === 'select') inp = '<select' + atr + '>' + (f.kosong ? '<option value="">' + esc(f.kosong) + '</option>' : '') + f.opsi.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
      else if (f.tipe === 'textarea') inp = '<textarea' + atr + ' rows="' + (f.baris || 3) + '">' + esc(val) + '</textarea>';
      else if (f.tipe === 'check') return '<label class="cek ' + (f.lebar || 'penuh') + '"><input type="checkbox"' + atr + (val === true || val === '1' || val === 1 ? ' checked' : '') + '> <span>' + esc(f.label) + '</span></label>';
      else inp = '<input type="' + (f.tipe || 'text') + '"' + atr + ' value="' + esc(val) + '"' + (f.tipe === 'text' || !f.tipe ? ' autocomplete="off"' : '') + '>';
      return '<label class="fld ' + (f.lebar || 'penuh') + '"><span>' + esc(f.label) + (f.wajib ? ' <b class="wjb">*</b>' : '') + '</span>' + inp + (f.bantuan ? '<small>' + esc(f.bantuan) + '</small>' : '') + '<em class="pesan-galat"></em></label>';
    }).join('') + '</div>';
  },
  baca: function (el) {
    var o = {};
    $$('[name]', el).forEach(function (i) { o[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
    return o;
  },
  tandaiGalat: function (el, er) {
    $$('.fld.galat', el).forEach(function (f) { f.classList.remove('galat'); });
    if (!er || !er.fields) return;
    Object.keys(er.fields).forEach(function (k) {
      var i = $('[name="' + k + '"]', el); if (!i) return;
      var f = i.closest('.fld'); if (f) { f.classList.add('galat'); $('.pesan-galat', f).textContent = er.fields[k]; }
    });
  }
};

/* ---------- Grafik SVG buatan sendiri ---------- */
var Grafik = {
  /* batang bertumpuk/berdampingan: data [{label, a, b}], seri [{k, nama, kelas}] */
  batang: function (data, seri, o) {
    o = o || {};
    if (!data.length) return UI.kosong('Belum ada data', '', 'grid');
    var W = 640, H = 220, kiri = 36, bawah = 28, atas = 12, lebar = W - kiri - 8, tinggi = H - bawah - atas;
    var maks = Math.max(1, Math.max.apply(null, data.map(function (d) { return seri.reduce(function (a, s) { return o.tumpuk ? a + (+d[s.k] || 0) : Math.max(a, +d[s.k] || 0); }, 0); })));
    var langkah = Grafik.langkah(maks), atasSkala = Math.ceil(maks / langkah) * langkah, gw = lebar / data.length, bw = Math.min(28, gw * 0.7 / (o.tumpuk ? 1 : seri.length));
    var y = function (v) { return atas + tinggi - v / atasSkala * tinggi; };
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img">';
    for (var v = 0; v <= atasSkala; v += langkah) s += '<line x1="' + kiri + '" x2="' + (W - 8) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="g-grid"/><text x="' + (kiri - 6) + '" y="' + (y(v) + 4) + '" class="g-sumbu" text-anchor="end">' + (o.uang ? Grafik.singkat(v) : v) + '</text>';
    data.forEach(function (d, i) {
      var cx = kiri + gw * i + gw / 2, dasar = 0;
      seri.forEach(function (sr, j) {
        var val = +d[sr.k] || 0, x = o.tumpuk ? cx - bw / 2 : cx - (bw * seri.length) / 2 + j * bw, y0 = o.tumpuk ? y(dasar + val) : y(val), h = o.tumpuk ? y(dasar) - y(dasar + val) : y(0) - y(val);
        if (val > 0) s += '<rect x="' + x + '" y="' + y0 + '" width="' + (bw - (o.tumpuk ? 0 : 2)) + '" height="' + Math.max(0, h) + '" rx="3" class="' + sr.kelas + '"><title>' + esc(d.label + ' · ' + sr.nama + ': ' + (o.uang ? Fmt.rp(val) : val)) + '</title></rect>';
        dasar += val;
      });
      s += '<text x="' + cx + '" y="' + (H - 10) + '" class="g-sumbu" text-anchor="middle">' + esc(o.labelFn ? o.labelFn(d.label) : d.label) + '</text>';
    });
    return s + '</svg>' + '<div class="legenda">' + seri.map(function (sr) { return '<span><i class="' + sr.kelas + '"></i>' + esc(sr.nama) + '</span>'; }).join('') + '</div>';
  },
  donat: function (bagian) {
    var total = bagian.reduce(function (a, b) { return a + b.nilai; }, 0);
    if (!total) return UI.kosong('Belum ada data', '', 'users');
    var r = 52, kel = 2 * Math.PI * r, off = 0, s = '<svg class="donat" viewBox="0 0 140 140" role="img">';
    bagian.forEach(function (b) { var pj = b.nilai / total * kel; s += '<circle cx="70" cy="70" r="' + r + '" class="' + b.kelas + '" stroke-dasharray="' + pj + ' ' + (kel - pj) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"><title>' + esc(b.nama + ': ' + b.nilai) + '</title></circle>'; off += pj; });
    s += '<text x="70" y="68" text-anchor="middle" class="donat-angka">' + Fmt.angka(total) + '</text><text x="70" y="86" text-anchor="middle" class="g-sumbu">total</text></svg>';
    return '<div class="donat-wrap">' + s + '<div class="legenda tegak">' + bagian.map(function (b) { return '<span><i class="' + b.kelas + '"></i>' + esc(b.nama) + ' <b>' + Fmt.angka(b.nilai) + '</b> (' + Math.round(b.nilai / total * 100) + '%)</span>'; }).join('') + '</div></div>';
  },
  langkah: function (m) { var p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p; return (n <= 2 ? 0.5 : n <= 5 ? 1 : 2) * p >= 1 ? (n <= 2 ? 0.5 : n <= 5 ? 1 : 2) * p : 1; },
  singkat: function (v) { return v >= 1e6 ? (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : v >= 1e3 ? Math.round(v / 1e3) + ' rb' : v; }
};

/* ---------- Pustaka Excel (dimuat hanya saat dibutuhkan) ---------- */
var Lib = {
  _x: null,
  xlsx: function () {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (this._x) return this._x;
    this._x = new Promise(function (ok, gagal) {
      var s = document.createElement('script');
      s.src = (CFG.XLSX_URL || 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
      s.onload = function () { ok(window.XLSX); }; s.onerror = function () { Lib._x = null; gagal(new Error('Pustaka Excel gagal dimuat. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
    return this._x;
  },
  unduhExcel: function (namaBerkas, lembar) {        // lembar: [{nama, baris:[{kolom:nilai}]}]
    return Lib.xlsx().then(function (X) {
      var wb = X.utils.book_new();
      lembar.forEach(function (l) { var ws = X.utils.json_to_sheet(l.baris.length ? l.baris : [{}]); if (l.lebar) ws['!cols'] = l.lebar.map(function (w) { return { wch: w }; }); X.utils.book_append_sheet(wb, ws, l.nama.slice(0, 31)); });
      X.writeFile(wb, namaBerkas);
    });
  },
  bacaExcel: function (file) {
    return Lib.xlsx().then(function (X) {
      return new Promise(function (ok, gagal) {
        var r = new FileReader();
        r.onload = function (e) { try { var wb = X.read(new Uint8Array(e.target.result), { type: 'array', cellDates: true }); ok(X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })); } catch (er) { gagal(new Error('Berkas Excel tidak bisa dibaca.')); } };
        r.onerror = function () { gagal(new Error('Berkas tidak bisa dibaca.')); };
        r.readAsArrayBuffer(file);
      });
    });
  },
  unduhJSON: function (namaBerkas, data) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = namaBerkas; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  },
  pilihBerkas: function (accept) {
    return new Promise(function (ok) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.onchange = function () { ok(i.files[0] || null); }; i.click(); });
  }
};

/* ---------- Cetak: kop surat bersama untuk semua dokumen ---------- */
var Cetak = {
  /* Kop resmi: logo Pemda di kiri, logo sekolah di kanan, 3 baris tebal (serif), alamat & kontak miring, garis ganda */
  kop: function (s) {
    if (s.gambar_kop) return '<div class="kop"><img class="kop-gambar" src="' + esc(s.gambar_kop) + '" alt="Kop surat"></div>';
    var bersih = function (v, re) { return String(v || '').replace(re, '').trim(); };
    var alamat = [s.alamat, s.kecamatan && ('Kec. ' + bersih(s.kecamatan, /^Kec(amatan|\.)\s*/i)), s.kota && ('Kab. ' + bersih(s.kota, /^Kab(upaten|\.)\s*/i)), s.provinsi && ('Prov. ' + bersih(s.provinsi, /^Prov(insi|\.)\s*/i))].filter(Boolean).join(' - ') + (s.kode_pos ? ' ' + s.kode_pos : '');
    var kontak = [s.telepon && ('Telp. ' + esc(s.telepon)), s.email && ('e-mail: <u>' + esc(s.email) + '</u>'), s.website && ('website: <u>' + esc(s.website) + '</u>')].filter(Boolean).join(' &ndash; ');
    var logo = function (src) { return '<div class="kop-logo">' + (src ? '<img src="' + esc(src) + '" alt="">' : '') + '</div>'; };
    return '<div class="kop">' + logo(s.logo_pemda) + '<div class="kop-teks">' +
      (s.kop1 ? '<div class="k1">' + esc(s.kop1) + '</div>' : '') + (s.kop2 ? '<div class="k1">' + esc(s.kop2) + '</div>' : '') +
      '<div class="k2">' + esc(s.nama) + '</div>' + (alamat ? '<div class="k3">' + esc(alamat) + '</div>' : '') + (kontak ? '<div class="k3">' + kontak + '</div>' : '') + '</div>' + logo(s.logo) + '</div>';
  },
  ttd: function (s, kiri) {
    var kanan = '<div class="ttd-blok"><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(s.tanggal_cetak || Fmt.hariIni()) + '</div><div>' + esc(s.kepsek_jabatan || 'Kepala Sekolah') + '</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.kepsek_nama) + '</div><div>NIP. ' + esc(s.kepsek_nip || '-') + '</div></div>';
    return '<div class="ttd">' + (kiri || '<div></div>') + kanan + '</div>';
  },
  buka: function (judul, isiHtml, o) {
    o = o || {};
    var f = document.createElement('iframe'); f.className = 'bingkai-cetak'; document.body.appendChild(f);
    var d = f.contentDocument;
    d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(judul) + '</title><style>' + Cetak.css(o.mendatar) + '</style></head><body>' + isiHtml + '</body></html>');
    d.close();
    var jalan = function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 1500); };
    var img = $$('img', d), sisa = img.length; if (!sisa) return setTimeout(jalan, 50);
    img.forEach(function (i) { if (i.complete) { if (!--sisa) jalan(); } else i.onload = i.onerror = function () { if (!--sisa) jalan(); }; });
  },
  css: function (mendatar) {
    return '@page{size:A4 ' + (mendatar ? 'landscape' : 'portrait') + ';margin:14mm 12mm}body{font-family:"Times New Roman",serif;font-size:11pt;color:#000}' +
      '.kop{display:flex;align-items:center;gap:12px;border-bottom:4px double #000;padding-bottom:6px;margin-bottom:14px;font-family:"Times New Roman",Times,serif;color:#000}.kop-logo{width:78px;height:78px;flex:none}.kop-logo img{width:78px;height:78px;object-fit:contain}.kop-gambar{width:100%;max-height:140px;object-fit:contain}' +
      '.kop-teks{flex:1;text-align:center;line-height:1.2}.kop .k1{font-size:13.5pt;font-weight:bold;text-transform:uppercase}.kop .k2{font-size:13.5pt;font-weight:bold;text-transform:uppercase}.kop .k3{font-size:10pt;font-style:italic;margin-top:1px}.kop .k3 u{color:#1d4ed8}h1,h2{text-align:center;margin:6px 0}h1{font-size:13pt}h2{font-size:11pt;font-weight:normal}' +
      'table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border:1px solid #000;padding:3px 5px;font-size:9.5pt;vertical-align:top}th{background:#eee}.tanpa-garis td{border:0;padding:2px 4px}' +
      '.ttd{display:flex;justify-content:space-between;margin-top:24px;page-break-inside:avoid}.ttd-blok{text-align:center;min-width:220px}.ttd-ruang{height:64px}.ttd-nama{font-weight:bold;text-decoration:underline}.hal{page-break-after:always}.hal:last-child{page-break-after:auto}.tengah{text-align:center}.kanan{text-align:right}';
  }
};

/* ---------- Shell aplikasi ---------- */
var Shell = {
  layarLogin: function () {
    document.body.className = 'mode-login';
    var app = $('#app'), b0 = (function () { try { return JSON.parse(localStorage.getItem('aksara_login_info') || 'null'); } catch (e) { return null; } })() || {};
    var ingat = (function () { try { return localStorage.getItem('aksara_ingat_user') || ''; } catch (e) { return ''; } })();
    var fitur = [['users', 'Kesiswaan', 'Buku induk, mutasi, dan rapor'], ['cash', 'Keuangan', 'Loket SPP & kuitansi thermal'], ['library', 'Perpustakaan', 'Katalog, anggota, peminjaman']];
    app.innerHTML = '<div class="login-wrap"><div class="login-dua">' +
      '<section class="login-kiri"><div class="login-merek"><div class="logo-aksara">' + (b0.logo ? '<img src="' + esc(b0.logo) + '" alt="">' : 'A') + '</div><div><small>' + esc(b0.sekolah || 'Sistem Informasi Sekolah') + '</small><h1>AKSARA</h1><p>Aplikasi Sekolah Terpadu</p></div></div>' +
      '<p class="login-sambut">Satu pintu untuk kesiswaan, rapor, keuangan, dan perpustakaan.</p>' +
      '<div class="login-fitur">' + fitur.map(function (f) { return '<div>' + ikon(f[0]) + '<b>' + f[1] + '</b><small>' + f[2] + '</small></div>'; }).join('') + '</div>' +
      '<div class="login-kiri-kaki"><span>v' + VERSI_FE + '</span>' + (b0.ta ? '<span>TA ' + esc(b0.ta) + '</span>' : '') + '</div></section>' +
      '<section class="login-kartu"><span class="lencana-server">' + (DEMO ? 'Mode demo' : 'Server AKSARA Online') + '</span><h2>Masuk ke Sistem</h2><p class="redup">Gunakan akun AKSARA yang diberikan admin sekolah.</p>' +
      '<form id="form-login" autocomplete="on">' +
      '<label class="fld"><span>Nama pengguna</span><input name="username" autocomplete="username" required autofocus value="' + esc(ingat) + '" placeholder="mis. operator"></label>' +
      '<label class="fld"><span>Kata sandi</span><div class="sandi-wrap"><input name="password" type="password" autocomplete="current-password" required placeholder="••••••••"><button type="button" class="btn-ikon" data-lihat aria-label="Tampilkan sandi">' + ikon('eye') + '</button></div></label>' +
      '<div class="baris-ingat"><label class="cek-baris"><input type="checkbox" id="ingat-user"' + (ingat ? ' checked' : '') + '> <span>Ingat nama pengguna</span></label><span class="lupa-sandi">Lupa sandi? Hubungi admin</span></div>' +
      '<button class="btn utama penuh besar" type="submit">Masuk ke Aplikasi ' + ikon('chevron') + '</button><p class="login-galat" role="alert"></p></form>' +
      '<div class="info-akses">' + ikon('shield') + '<div><b>Akses Staf Terpadu</b><small>Admin, operator TU, guru, wali kelas, bendahara, dan pustakawan masuk dari halaman yang sama. Menu menyesuaikan peran.</small></div></div>' +
      (DEMO ? '<div class="catatan-demo">' + ikon('info') + '<div><b>Mode demo.</b> Data tersimpan di peramban ini saja. Masuk dengan <code>admin</code> / <code>admin123</code>. Coba juga peran lain: <code>operator</code> / <code>operator123</code>, <code>wali</code> / <code>wali1234</code>, <code>guru</code> / <code>guru1234</code>, <code>bendahara</code> / <code>bendahara123</code>, <code>pustakawan</code> / <code>pustaka123</code>.</div></div>' : '') +
      '</section></div></div>';
    API.hangatkan('login');
    var f = $('#form-login');
    $('[data-lihat]', f).onclick = function () { var i = $('[name=password]', f); i.type = i.type === 'password' ? 'text' : 'password'; };
    f.onsubmit = function (e) {
      e.preventDefault();
      var b = $('button[type=submit]', f), v = Form.baca(f), g = $('.login-galat', f);
      try { if ($('#ingat-user').checked) localStorage.setItem('aksara_ingat_user', v.username); else localStorage.setItem('aksara_ingat_user', ''); } catch (x) { }
      b.disabled = true; b.classList.add('memuat'); g.textContent = '';
      Sesi.masuk(v.username, v.password).then(function () {
        if (location.hash.replace(/^#\/?/, '') === '') history.replaceState(null, '', '#/' + Router.halamanAwal());
        Shell.pasang();
      }, function (er) { b.disabled = false; b.classList.remove('memuat'); g.textContent = er.message; });
    };
  },
  pasang: function () {
    var b = Sesi.boot, me = b.me;
    document.body.className = 'mode-app';
    try { localStorage.setItem('aksara_login_info', JSON.stringify({ sekolah: b.sekolah.nama, logo: b.sekolah.logo || '', ta: b.ta.aktif })); } catch (e) { }
    var grup = {}, urutan = [];
    b.menu.forEach(function (m) { if (!grup[m.grup]) { grup[m.grup] = []; urutan.push(m.grup); } grup[m.grup].push(m); });
    var bawah = b.menu.filter(function (m) { return !m.segera && m.id !== 'akun'; }).slice(0, 4);
    $('#app').innerHTML =
      '<div id="progres"></div><div class="cangkang"><aside id="samping"><div class="merek"><div class="logo-aksara kecil">' + (b.sekolah.logo ? '<img src="' + esc(b.sekolah.logo) + '" alt="">' : 'A') + '</div><div><b>AKSARA</b><small>' + esc(b.sekolah.nama) + '</small></div></div><nav id="nav">' +
      urutan.map(function (g) {
        return '<div class="nav-grup">' + esc(g) + '</div>' + grup[g].map(function (m) {
          return m.segera ? '<span class="nav-item segera" title="Dibangun pada tahap berikutnya">' + ikon(m.ikon) + '<span>' + esc(m.judul) + '</span><i>segera</i></span>'
            : '<a class="nav-item" href="#/' + m.id + '" data-id="' + m.id + '" title="' + esc(m.judul) + '">' + ikon(m.ikon) + '<span>' + esc(m.judul) + '</span></a>';
        }).join('');
      }).join('') + '</nav>' +
      '<div class="promo-ponsel">' + ikon('phone') + '<b>Pasang AKSARA di ponsel</b><small>Buka lebih cepat dari layar utama.</small><button class="btn kecil" id="btn-pasang">Cara pasang</button></div>' +
      '<div class="samping-kaki">' + (DEMO ? '<span class="lencana kuning">Mode demo</span>' : '') + '<small>v' + VERSI_FE + '</small></div></aside>' +
      '<div id="tutup-samping"></div><main id="utama"><header id="atas"><button class="btn-ikon" id="btn-menu" aria-label="Menu">' + ikon('menu') + '</button><h2 id="judul-hal"></h2>' +
      '<label class="cari-global">' + ikon('search') + '<input id="cari-global" placeholder="' + esc(Shell.petunjukCari()) + '" autocomplete="off" aria-label="Pencarian cepat"></label>' +
      '<span id="status-jaringan" class="lencana merah" hidden>Offline</span>' +
      '<div class="ta-pilih" title="Tahun ajaran aktif">' + ikon('clock') + '<span>TA ' + esc(b.ta.aktif) + '</span></div>' +
      '<div class="pengguna" id="menu-pengguna" tabindex="0"><div class="avatar">' + (me.foto ? '<img src="' + esc(me.foto) + '" alt="">' : esc((me.nama || '?').charAt(0))) + '</div><div class="pengguna-teks"><b>' + esc(me.nama) + '</b><small>' + esc(b.peranNama) + '</small></div>' +
      '<div class="dropdown"><a href="#/akun">' + ikon('user') + 'Akun saya</a><button id="btn-keluar">' + ikon('logout') + 'Keluar</button></div></div></header>' +
      (me.wajib_ganti ? '<div class="pita-peringatan">' + ikon('key') + '<span>Anda masih memakai sandi awal. <a href="#/akun">Ganti sandi sekarang</a> agar akun aman.</span></div>' : '') +
      '<div id="isi"></div></main></div>' +
      '<nav id="tab-bawah">' + bawah.map(function (m) { return '<a href="#/' + m.id + '" data-id="' + m.id + '" class="nav-item">' + ikon(m.ikon) + '<span>' + esc(m.judul.split(' ')[0]) + '</span></a>'; }).join('') +
      '<button id="btn-lainnya" class="nav-item">' + ikon('menu') + '<span>Lainnya</span></button></nav>';
    if (!$('#toasts')) { var t = document.createElement('div'); t.id = 'toasts'; document.body.appendChild(t); }
    $('#btn-menu').onclick = function () { document.body.classList.toggle('samping-buka'); };
    $('#btn-lainnya').onclick = function () { document.body.classList.toggle('samping-buka'); };
    $('#tutup-samping').onclick = function () { document.body.classList.toggle('samping-buka', false); };
    $('#btn-keluar').onclick = function () { T('auth.logout', {}, { diam: true }).catch(function () { }); Sesi.keluar(); };
    $('#nav').addEventListener('click', function (e) { if (e.target.closest('a')) document.body.classList.toggle('samping-buka', false); });
    $('#btn-pasang').onclick = function () {
      UI.modal({ judul: 'Pasang AKSARA di ponsel', isi: '<ol class="teks langkah-pasang"><li><b>Android (Chrome):</b> buka alamat AKSARA, ketuk menu ⋮ lalu <b>Tambahkan ke layar utama</b>.</li><li><b>iPhone (Safari):</b> ketuk tombol Bagikan lalu <b>Tambah ke Layar Utama</b>.</li><li>Ikon AKSARA muncul di layar utama dan terbuka seperti aplikasi.</li></ol>', tombol: [{ teks: 'Mengerti', kelas: 'utama', nilai: true }] });
    };
    $('#cari-global').addEventListener('keydown', function (e) { if (e.key === 'Enter') Shell.cari(e.target.value.trim()); });
    Router.tampilkan();
    Shell.prefetchPeran();
  },
  tandaiMenu: function (id) { $$('.nav-item').forEach(function (a) { a.classList.toggle('aktif', a.dataset.id === id); }); },
  /* Pencarian cepat di kepala: diarahkan ke halaman yang dimiliki peran */
  tujuanCari: function () {
    var t = [['siswa', 'q', 'Cari siswa, NIS, NISN…'], ['loket', 'cari', 'Cari siswa untuk bayar SPP…'], ['buku', 'q', 'Cari judul atau kode buku…'], ['rapor-nilai', 'cari', 'Cari mapel atau kelas…']];
    for (var i = 0; i < t.length; i++) if (Router.boleh(t[i][0])) return t[i];
    return null;
  },
  petunjukCari: function () { var t = Shell.tujuanCari(); return t ? t[2] : 'Cari…'; },
  cari: function (q) {
    var t = Shell.tujuanCari(); if (!t || !q) return;
    HST[t[0]] = HST[t[0]] || {}; HST[t[0]][t[1]] = q; if (t[0] === 'loket') HST.loket.siswa_id = '';
    if (Router.aktif === t[0]) Router.muatUlang(); else Router.ke(t[0]);
  },
  statusJaringan: function (putus) { var s = $('#status-jaringan'); if (s) s.hidden = !putus; },
  /* Ambil lebih dulu menu teratas milik peran saat idle */
  prefetchPeran: function () {
    var daftar = Sesi.boot.menu.filter(function (m) { return !m.segera; }).slice(0, 6).reduce(function (a, m) { var d = Halaman[m.id]; return d && d.muat ? a.concat(d.muat(HST[m.id] || {})) : a; }, []);
    Data.prefetch(daftar);
  }
};

/* Prefetch niat: kursor/jari mendekati tautan menu → ambil data halaman itu segera */
(function () {
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
      var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
      if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
      niat[id] = Date.now(); Data.prefetch(d.muat(HST[id] || {}), true);
    }, { passive: true });
  });
})();

/* ---------- Boot aplikasi ---------- */
function mulaiAKSARA() {
  if (!$('#toasts')) { var t = document.createElement('div'); t.id = 'toasts'; document.body.appendChild(t); }
  window.addEventListener('hashchange', function () { var kw = CekKuitansi.kode(); if (kw) return CekKuitansi.tampil(kw); if (Sesi.boot) Router.tampilkan(); });
  var kwAwal = window.CekKuitansi && CekKuitansi.kode();
  if (kwAwal) { CekKuitansi.tampil(kwAwal); return; }                  // halaman publik cek keaslian kuitansi (tanpa login)
  window.addEventListener('pagehide', function () { if (Sesi.uid) Data.simpanSesiSekarang(); });   // F5 tepat setelah membuka menu tetap instan
  var punyaSesi = Sesi.muat(), bootLama = punyaSesi ? Sesi.bootTersimpan() : null;
  if (punyaSesi && bootLama) {                       // F5: 0 menunggu
    Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Shell.pasang();
    API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
      if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); Shell.pasang(); }
    }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
  } else if (punyaSesi) {
    $('#app').innerHTML = '<div class="memuat-awal"><div class="logo-aksara">A</div><p>Memuat AKSARA…</p></div>';
    API.hangatkan('admin');
    Sesi.muatBoot().then(function () { Data.pulihkanSesi(); Shell.pasang(); }, function () { Sesi.hapus(); Shell.layarLogin(); });
  } else Shell.layarLogin();
}

/* ---------- Urutkan tabel: klik judul kolom (semua tabel .tabel) ----------
   Berlaku otomatis untuk setiap tabel yang dirender. Klik sekali = naik, dua kali = turun,
   tiga kali = urutan awal. Pilihan diingat per halaman selama sesi sehingga tetap berlaku
   saat data disegarkan di latar. Baris ringkasan (total / rata-rata) selalu di bawah. */
var Urut = (function () {
  var BULAN_ID = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  var ingat = {};                                   // kunci tabel → { kol, arah }
  function teksSel(td) {
    if (!td) return '';
    var inp = td.querySelector('input:not([type=checkbox]), select, textarea');
    if (inp) return inp.value;
    var t = td.getAttribute('data-urut'); if (t !== null) return t;
    return td.textContent.replace(/\s+/g, ' ').trim();
  }
  function nilai(s) {
    s = String(s).trim();
    if (!s || s === '-' || s === '–') return { kosong: true };
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return { n: +m[1] * 1e4 + +m[2] * 100 + +m[3] };
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return { n: +m[3] * 1e4 + +m[2] * 100 + +m[1] };
    m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/); if (m && BULAN_ID[m[2].toLowerCase()]) return { n: +m[3] * 1e4 + BULAN_ID[m[2].toLowerCase()] * 100 + +m[1] };
    var a = s.replace(/^Rp\s*/i, '').replace(/\s*(%|hari|siswa|buku|kali)$/i, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(a)) return { n: +a.replace(/\./g, '').replace(',', '.') };
    if (/^-?\d+(,\d+)?$/.test(a)) return { n: +a.replace(',', '.') };
    if (/^-?\d+\.\d+$/.test(a)) return { n: +a };
    return { t: s.toLowerCase() };
  }
  function banding(x, y) {
    if (x.kosong || y.kosong) return x.kosong && y.kosong ? 0 : x.kosong ? 1 : -1;     // kosong selalu di bawah
    if (x.n !== undefined && y.n !== undefined) return x.n - y.n;
    if (x.n !== undefined) return -1; if (y.n !== undefined) return 1;
    return x.t.localeCompare(y.t, 'id', { numeric: true, sensitivity: 'base' });
  }
  /* peta kolom judul (memperhitungkan rowspan/colspan) → indeks kolom data */
  function petaJudul(tabel) {
    var grid = [], hasil = [];
    $$('thead tr', tabel).forEach(function (tr, r) {
      grid[r] = grid[r] || []; var c = 0;
      Array.prototype.forEach.call(tr.cells, function (th) {
        while (grid[r][c]) c++;
        var rs = th.rowSpan || 1, cs = th.colSpan || 1;
        for (var i = 0; i < rs; i++) for (var j = 0; j < cs; j++) { grid[r + i] = grid[r + i] || []; grid[r + i][c + j] = 1; }
        if (cs === 1) hasil.push({ th: th, kol: c });
        c += cs;
      });
    });
    return hasil;
  }
  function selKolom(tr, kol) {
    var c = 0;
    for (var i = 0; i < tr.cells.length; i++) { var cs = tr.cells[i].colSpan || 1; if (kol >= c && kol < c + cs) return cs === 1 ? tr.cells[i] : null; c += cs; }
    return null;
  }
  function bolehUrut(th) {
    if (th.classList.contains('aksi') || th.classList.contains('cek-sel') || th.hasAttribute('data-tanpa-urut')) return false;
    if (th.querySelector('input, button, select')) return false;
    return th.textContent.trim() !== '';
  }
  function kunci(tabel) {
    var hal = tabel.closest('.isi-hal'), semua = hal ? $$('table.tabel', hal) : [tabel];
    return (hal ? hal.getAttribute('data-hal') : 'modal') + '#' + semua.indexOf(tabel) + '#' + $$('thead th', tabel).map(function (t) { return t.textContent.trim(); }).join('|').slice(0, 120);
  }
  function terapkan(tabel, kol, arah) {
    var tb = tabel.tBodies[0]; if (!tb) return;
    var rows = Array.prototype.slice.call(tb.rows);
    if (!tabel.__asal) tabel.__asal = rows.slice();
    var tetap = rows.filter(function (r) { return r.classList.contains('baris-rata') || r.classList.contains('total') || r.hasAttribute('data-tetap') || (r.cells.length === 1 && r.cells[0].colSpan > 1); });
    var isi = rows.filter(function (r) { return tetap.indexOf(r) < 0; });
    if (!arah) isi = tabel.__asal.filter(function (r) { return isi.indexOf(r) >= 0; });
    else {
      var v = isi.map(function (r, i) { return { r: r, v: nilai(teksSel(selKolom(r, kol))), i: i }; });
      v.sort(function (a, b) { var h = banding(a.v, b.v); if (a.v.kosong || b.v.kosong) return h || a.i - b.i; return (arah === 'turun' ? -h : h) || a.i - b.i; });
      isi = v.map(function (x) { return x.r; });
    }
    var f = document.createDocumentFragment(); isi.concat(tetap).forEach(function (r) { f.appendChild(r); }); tb.appendChild(f);
    petaJudul(tabel).forEach(function (p) {
      var aktif = arah && p.kol === kol;
      p.th.classList.toggle('urut-naik', aktif && arah === 'naik'); p.th.classList.toggle('urut-turun', aktif && arah === 'turun');
      if (p.th.classList.contains('bisa-urut')) p.th.setAttribute('aria-sort', aktif ? (arah === 'naik' ? 'ascending' : 'descending') : 'none');
    });
  }
  function siapkan(tabel) {
    if (!tabel.tHead) return;
    if (tabel.__urutSiap) {                                   // isi tbody diganti tanpa mengganti tabel → urutkan lagi
      var tb = tabel.tBodies[0], baru = tb && Array.prototype.some.call(tb.rows, function (r) { return !tabel.__baris.has(r); });
      if (!baru) return;
      tabel.__asal = null; tabel.__baris = new Set(tb.rows);
      var k0 = ingat[kunci(tabel)]; if (k0) terapkan(tabel, k0.kol, k0.arah);
      return;
    }
    tabel.__baris = new Set(tabel.tBodies[0] ? tabel.tBodies[0].rows : []);
    tabel.__urutSiap = true; tabel.__asal = null;
    petaJudul(tabel).forEach(function (p) {
      if (!bolehUrut(p.th)) return;
      p.th.classList.add('bisa-urut'); p.th.tabIndex = 0; p.th.setAttribute('aria-sort', 'none'); p.th.title = (p.th.title ? p.th.title + ' · ' : '') + 'Klik untuk mengurutkan';
      p.th.__kol = p.kol;
    });
    var k = ingat[kunci(tabel)]; if (k) terapkan(tabel, k.kol, k.arah);
  }
  function klik(th) {
    var tabel = th.closest('table'); if (!tabel || th.__kol === undefined) return;
    var key = kunci(tabel), now = ingat[key], arah = !now || now.kol !== th.__kol ? 'naik' : now.arah === 'naik' ? 'turun' : '';
    if (arah) ingat[key] = { kol: th.__kol, arah: arah }; else delete ingat[key];
    terapkan(tabel, th.__kol, arah);
  }
  function pindai(akar) { $$('table.tabel', akar || document).forEach(siapkan); }
  var antre = false;
  function pasang() {
    document.addEventListener('click', function (e) { var th = e.target.closest && e.target.closest('th.bisa-urut'); if (th && !e.target.closest('a, button, input')) klik(th); });
    document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('th.bisa-urut')) { e.preventDefault(); klik(e.target); } });
    new MutationObserver(function () { if (antre) return; antre = true; var jalan = function () { antre = false; pindai(); }; if (window.requestIdleCallback) requestIdleCallback(jalan, { timeout: 400 }); else setTimeout(jalan, 60); }).observe(document.body, { childList: true, subtree: true });   // dipindai setelah layar tergambar: tidak menambah waktu buka menu
    pindai();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
  return { pindai: pindai, nilai: nilai, banding: banding };
})();
