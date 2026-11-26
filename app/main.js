/* Amajing Rekap PO — aplikasi utama (data tersimpan di HP pengguna) */
(function () {
  'use strict';
  var C = window.RPO_CONFIG || {};
  var KEY = 'rpo_data_v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- util ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { return 'Rp' + Math.round(n || 0).toLocaleString('id-ID'); }
  function rpShort(n) {
    if (n >= 1e6) return 'Rp' + (Math.round(n / 1e5) / 10).toLocaleString('id-ID') + ' jt';
    if (n >= 1e3) return 'Rp' + Math.round(n / 1e3).toLocaleString('id-ID') + ' rb';
    return rp(n);
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function fmtDate(s) { try { return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s; } }
  function normName(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function normPhone(v) {
    var d = String(v || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (d.indexOf('0') === 0) d = '62' + d.slice(1);
    if (d.indexOf('8') === 0) d = '62' + d;
    return /^62\d{8,13}$/.test(d) ? d : '';
  }

  // ---------- data ----------
  function blank() {
    return { v: 1, products: [], pos: [], settings: { seller: '', bank: '', license: '', licInfo: null }, deviceId: 'd' + uid() + uid() };
  }
  var db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { db = blank(); }
  if (!db.deviceId) db.deviceId = 'd' + uid() + uid();
  var storageOk = true;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); storageOk = true; }
    catch (e) { if (storageOk) toast('⚠️ Data tidak bisa disimpan di browser ini. Unduh cadangan di Setelan.'); storageOk = false; }
  }
  save();

  function isPro() {
    var L = db.settings.licInfo;
    if (!L) return false;
    return !L.until || new Date(L.until).getTime() > Date.now();
  }
  function demoMode() { return !C.API_URL; }
  function product(id) { return db.products.find(function (p) { return p.id === id; }); }
  function productByName(n) { n = normName(n); return db.products.find(function (p) { return normName(p.name) === n; }); }
  function getPO(id) { return db.pos.find(function (p) { return p.id === id; }); }

  function orderLines(o) {
    var lines = [];
    Object.keys(o.items || {}).forEach(function (pid) {
      var q = o.items[pid]; if (!q) return;
      var p = product(pid);
      lines.push({ name: p ? p.name : '(produk dihapus)', q: q, sub: q * (p ? p.price : 0) });
    });
    return lines;
  }
  function orderTotal(o) { return orderLines(o).reduce(function (a, l) { return a + l.sub; }, 0); }
  function poStats(po) {
    var s = { buyers: po.orders.length, items: 0, omzet: 0, unpaid: 0, undone: 0, paidAmt: 0, prod: {} };
    po.orders.forEach(function (o) {
      var t = orderTotal(o);
      s.omzet += t; if (o.paid) s.paidAmt += t; else s.unpaid++;
      if (!o.done) s.undone++;
      Object.keys(o.items || {}).forEach(function (pid) { var q = o.items[pid]; if (q > 0) { s.items += q; s.prod[pid] = (s.prod[pid] || 0) + q; } });
    });
    return s;
  }

  // ---------- UI helpers ----------
  var toastT;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2600);
  }
  var sheetOnClose = null, lastFocus = null;
  function openSheet(title, html, onClose) {
    lastFocus = document.activeElement;
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = html;
    $('#sheetBg').hidden = false;
    document.body.style.overflow = 'hidden';
    sheetOnClose = onClose || null;
    setTimeout(function () { var f = $('#sheetBody input, #sheetBody textarea, #sheetBody button'); if (f && f.tagName !== 'BUTTON') f.focus(); }, 40);
    return $('#sheetBody');
  }
  function closeSheet() {
    $('#sheetBg').hidden = true; document.body.style.overflow = '';
    if (sheetOnClose) { var f = sheetOnClose; sheetOnClose = null; f(); }
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }
  $('#sheetClose').addEventListener('click', closeSheet);
  $('#sheetBg').addEventListener('click', function (e) { if (e.target.id === 'sheetBg') closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#sheetBg').hidden) closeSheet(); });
  $('#backBtn').addEventListener('click', function () { history.length > 1 ? history.back() : (location.hash = '#/'); });

  function copyText(t) {
    var done = function () { toast('✓ Tersalin. Tempel di WA atau catatan.'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, function () { fallback(); });
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Gagal menyalin'); }
      document.body.removeChild(ta);
    }
  }
  function setBar(title, back) {
    $('#barTitle').textContent = title;
    $('#backBtn').hidden = !back;
    var b = $('#planBadge');
    b.textContent = isPro() ? 'Pro' : demoMode() ? 'Demo' : 'Gratis';
    b.className = 'plan-badge' + (isPro() ? ' pro' : '');
  }
  function setTab(t) { $$('#tabs a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-tab') === t); }); }
  function footer() {
    return '<div class="foot">Dibuat oleh<img src="../brand/amajing-labs-logo-kecil.svg" alt="Amajing Labs"> · ' +
      '<a href="https://forms.gle/fZAtNMCwKqhQhgpKA" target="_blank" rel="noopener">💬 Kirim masukan</a> · ' +
      '<a href="https://saweria.co/amajinglabs" target="_blank" rel="noopener">☕ Traktir kopi</a></div>';
  }

  // ---------- router ----------
  var view = $('#view');
  function route() {
    var h = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (h[0] === 'po' && h[1]) return renderPO(h[1], h[2] || 'pesanan');
    if (h[0] === 'produk') return renderProducts();
    if (h[0] === 'setelan') return renderSettings();
    return renderHome();
  }
  window.addEventListener('hashchange', route);

  // ---------- HOME ----------
  function renderHome() {
    setBar(C.APP_NAME || 'Rekap PO', false); setTab('po');
    var h = '';
    if (!db.products.length) {
      h += '<div class="card"><h3>👋 Selamat datang!</h3><p class="muted small">Mulai dengan 3 langkah:</p>' +
        '<ol class="small" style="padding-left:18px;margin:0 0 12px"><li>Isi daftar produk &amp; harga</li><li>Buat PO baru</li><li>Tempel chat order dari WhatsApp</li></ol>' +
        '<div class="row"><a class="btn green sm" href="#/produk">Isi produk</a><button class="btn ghost sm" id="sampleBtn">Pakai data contoh</button></div></div>';
    }
    if (!db.pos.length) {
      h += '<div class="empty"><span class="big">📋</span>Belum ada PO.<br>Tekan <b>+ PO baru</b> untuk mulai.</div>';
    } else {
      h += '<div class="section-title">PO kamu</div>';
      db.pos.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || b.created - a.created; }).forEach(function (po) {
        var s = poStats(po);
        h += '<a class="card" href="#/po/' + po.id + '"><div class="ord-head"><h3>' + esc(po.name) + '</h3><span class="ord-total">' + rpShort(s.omzet) + '</span></div>' +
          '<div class="muted small">' + fmtDate(po.date) + ' · ' + s.buyers + ' pembeli · ' + s.items + ' item' +
          (s.unpaid ? ' · <span style="color:var(--red)">' + s.unpaid + ' belum bayar</span>' : s.buyers ? ' · <span style="color:var(--ok)">semua lunas</span>' : '') + '</div></a>';
      });
    }
    h += footer();
    h += '<button class="btn fab" id="newPO">+ PO baru</button>';
    view.innerHTML = h;
    $('#newPO').onclick = newPOSheet;
    var sb = $('#sampleBtn'); if (sb) sb.onclick = loadSample;
  }

  function newPOSheet(po) {
    var edit = po && po.id;
    var body = openSheet(edit ? 'Ubah PO' : 'PO baru',
      '<label class="f">Nama PO<input id="poName" maxlength="60" value="' + esc(edit ? po.name : 'PO ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })) + '"></label>' +
      '<label class="f">Tanggal kirim / jadi<input id="poDate" type="date" value="' + esc(edit ? po.date : today()) + '"></label>' +
      '<button class="btn block" id="poSave">' + (edit ? 'Simpan' : 'Buat PO') + '</button>');
    $('#poSave', body).onclick = function () {
      var name = $('#poName').value.trim() || 'PO';
      if (edit) { po.name = name; po.date = $('#poDate').value || po.date; save(); closeSheet(); route(); return; }
      var np = { id: uid(), name: name, date: $('#poDate').value || today(), created: Date.now(), orders: [] };
      db.pos.push(np); save(); closeSheet();
      location.hash = '#/po/' + np.id;
    };
  }

  function loadSample() {
    db.products = [
      { id: uid(), name: 'Brownies', price: 85000, aliases: ['brownis', 'browni'] },
      { id: uid(), name: 'Nastar', price: 95000, aliases: [] },
      { id: uid(), name: 'Kastengel', price: 100000, aliases: ['kaastengel', 'kastangel'] },
      { id: uid(), name: 'Putri salju', price: 90000, aliases: ['putsal'] }
    ];
    if (!db.settings.seller) db.settings.seller = 'Dapur Bunda';
    if (!db.settings.bank) db.settings.bank = 'BCA 1234567890 a.n. Bunda (contoh)';
    var po = { id: uid(), name: 'PO Kue Natal (contoh)', date: today(), created: Date.now(), orders: [] };
    db.pos.push(po); save();
    location.hash = '#/po/' + po.id;
    setTimeout(function () { pasteSheet(po, SAMPLE_CHAT); }, 150);
  }
  var SAMPLE_CHAT = [
    '[08.02, 27/11/2026] Rina Sawojajar: Kak brownies 2 sama nastar 1 ya',
    '[08.05, 27/11/2026] Dapur Bunda: Siap kak 🙏',
    '[08.11, 27/11/2026] Mama Kenzo: aku kastengel 3 toples',
    '[08.11, 27/11/2026] Mama Kenzo: kirim ke Jl. Danau Toba 12 Sawojajar',
    '[08.20, 27/11/2026] Bu Wati RT 5: nastar dua kak, udah tf ya',
    '[08.34, 27/11/2026] Rina Sawojajar: eh browniesnya tambah 1 deh',
    '[09.02, 27/11/2026] Dewi: 2 putri salju 1 nastar, ambil sendiri',
    '[09.15, 27/11/2026] Pak Hadi: brownis 1 kastengel 1',
    'alamat: Perum Griya Shanti B3, wa 0812 3344 5566',
    '[09.40, 27/11/2026] Mama Kenzo: kak nastar 1 juga ya, sudah transfer',
    '[10.01, 27/11/2026] Dewi: putri salju nya ga jadi 1 ya kak',
    '[10.12, 27/11/2026] Sinta: mau tanya kak, kapan dikirim?'
  ].join('\n');

  // ---------- PO ----------
  var filter = 'semua';
  function renderPO(id, tab) {
    var po = getPO(id);
    if (!po) { location.hash = '#/'; return; }
    setBar(po.name, true); setTab('po');
    var s = poStats(po);
    var h = '<div class="stats">' +
      '<div class="stat"><b>' + s.buyers + '</b><span>pembeli</span></div>' +
      '<div class="stat"><b>' + s.items + '</b><span>item</span></div>' +
      '<div class="stat"><b>' + rpShort(s.omzet) + '</b><span>omzet</span></div>' +
      '<div class="stat"><b>' + rpShort(s.omzet - s.paidAmt) + '</b><span>belum masuk</span></div></div>';
    h += '<button class="btn block" id="pasteBtn">📥 Tempel chat order</button>';
    h += '<div class="seg" style="margin-top:12px"><button data-tab="pesanan" class="' + (tab === 'pesanan' ? 'on' : '') + '">🧾 Pesanan</button>' +
      '<button data-tab="produksi" class="' + (tab === 'produksi' ? 'on' : '') + '">🧁 Produksi</button></div>';
    h += tab === 'produksi' ? produksiHtml(po, s) : pesananHtml(po, s);
    h += '<div class="row" style="margin-top:16px"><button class="btn ghost sm" id="copyAll">📋 Salin rekap</button>' +
      '<button class="btn ghost sm" id="addManual">✍️ Tambah manual</button><span class="spacer"></span>' +
      '<button class="link-btn" id="editPO">Ubah PO</button><button class="link-btn" style="color:var(--red)" id="delPO">Hapus</button></div>';
    view.innerHTML = h;

    $('#pasteBtn').onclick = function () { pasteSheet(po); };
    $$('.seg button').forEach(function (b) { b.onclick = function () { location.replace('#/po/' + po.id + '/' + b.getAttribute('data-tab')); }; });
    $('#copyAll').onclick = function () { copyText(summaryText(po)); };
    $('#addManual').onclick = function () { if (canAdd(po, 1)) editOrder(po, null); };
    $('#editPO').onclick = function () { newPOSheet(po); };
    $('#delPO').onclick = function () {
      if (confirm('Hapus "' + po.name + '" beserta ' + po.orders.length + ' pesanannya? Tidak bisa dibatalkan.')) {
        db.pos = db.pos.filter(function (p) { return p !== po; }); save(); location.hash = '#/';
      }
    };
    $$('[data-filter]').forEach(function (b) { b.onclick = function () { filter = b.getAttribute('data-filter'); renderPO(id, 'pesanan'); }; });
    $$('[data-act]').forEach(function (b) {
      b.onclick = function (e) {
        var o = po.orders.find(function (x) { return x.id === b.getAttribute('data-id'); }); if (!o) return;
        var act = b.getAttribute('data-act');
        if (act === 'paid') { o.paid = !o.paid; save(); renderPO(id, tab); }
        else if (act === 'done') { o.done = !o.done; save(); renderPO(id, tab); }
        else if (act === 'edit') editOrder(po, o);
        else if (act === 'bill') { e.preventDefault(); sendBill(o); }
      };
    });
    var ex = $('#copyProd'); if (ex) ex.onclick = function () { copyText(produksiText(po)); };
  }

  function pesananHtml(po, s) {
    if (!po.orders.length) return '<div class="empty"><span class="big">💬</span>Belum ada pesanan.<br>Salin chat order dari WhatsApp, lalu tekan <b>Tempel chat order</b>.</div>';
    var f = [['semua', 'Semua ' + po.orders.length], ['belum-bayar', 'Belum bayar ' + s.unpaid], ['belum-kirim', 'Belum dikirim ' + s.undone], ['catatan', 'Ada catatan']];
    var h = '<div class="filter">' + f.map(function (x) { return '<button data-filter="' + x[0] + '" class="' + (filter === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var list = po.orders.filter(function (o) {
      return filter === 'belum-bayar' ? !o.paid : filter === 'belum-kirim' ? !o.done : filter === 'catatan' ? !!o.note : true;
    });
    if (!list.length) h += '<div class="empty">Tidak ada pesanan di filter ini. 🎉</div>';
    list.forEach(function (o) {
      var lines = orderLines(o), total = orderTotal(o);
      var ship = o.delivery === 'ambil' ? '🏠 Ambil sendiri' : o.delivery === 'kirim' ? '🚚 ' + (o.address || 'Kirim (alamat?)') : '❓ Kirim/ambil?';
      h += '<div class="card"><div class="ord-head"><button class="link-btn ord-name" style="color:inherit;padding:0;font-size:16px;text-align:left" data-act="edit" data-id="' + o.id + '">' + esc(o.buyer) + ' ✏️</button>' +
        '<span class="ord-total">' + rp(total) + '</span></div>' +
        '<div class="ord-items">' + (lines.length ? lines.map(function (l) { return esc(l.name) + ' × ' + l.q; }).join(', ') : '<span class="muted">Belum ada item</span>') + '</div>' +
        '<div class="muted small" style="margin:-4px 0 8px">' + esc(ship) + (o.phone ? ' · 📞 ' + esc(o.phone) : '') + '</div>' +
        (o.note ? '<div class="ord-note">📝 ' + esc(o.note) + '</div>' : '') +
        '<div class="ord-foot"><button class="tog ' + (o.paid ? 'yes' : 'no') + '" data-act="paid" data-id="' + o.id + '">' + (o.paid ? '✓ Lunas' : 'Belum bayar') + '</button>' +
        '<button class="tog ' + (o.done ? 'yes' : 'neutral') + '" data-act="done" data-id="' + o.id + '">' + (o.done ? '✓ ' + (o.delivery === 'ambil' ? 'Sudah diambil' : 'Sudah dikirim') : (o.delivery === 'ambil' ? 'Belum diambil' : 'Belum dikirim')) + '</button>' +
        '<span class="spacer"></span><a href="#" class="link-btn" data-act="bill" data-id="' + o.id + '">📲 ' + (o.paid ? 'Konfirmasi' : 'Tagih') + '</a></div></div>';
    });
    return h;
  }

  function produksiHtml(po, s) {
    var ids = Object.keys(s.prod);
    if (!ids.length) return '<div class="empty">Belum ada yang perlu diproduksi.</div>';
    var h = '<div class="card"><div class="chips">';
    ids.forEach(function (pid) { var p = product(pid); h += '<span class="chip">' + esc(p ? p.name : '?') + ' · ' + s.prod[pid] + '</span>'; });
    h += '</div></div>';
    ids.forEach(function (pid) {
      var p = product(pid);
      h += '<div class="card"><div class="ord-head"><h3>' + esc(p ? p.name : '(produk dihapus)') + '</h3><span class="ord-total">' + s.prod[pid] + '</span></div><div class="small muted">';
      h += po.orders.filter(function (o) { return o.items[pid] > 0; }).map(function (o) { return esc(o.buyer) + ' (' + o.items[pid] + ')'; }).join(' · ');
      h += '</div></div>';
    });
    h += '<button class="btn ghost sm" id="copyProd">📋 Salin daftar produksi</button>';
    return h;
  }

  function summaryText(po) {
    var s = poStats(po), t = '*' + po.name + '* (' + fmtDate(po.date) + ')\n\n*Produksi:*\n';
    Object.keys(s.prod).forEach(function (pid) { var p = product(pid); t += '• ' + (p ? p.name : '?') + ': ' + s.prod[pid] + '\n'; });
    t += '\n*Pesanan:*\n';
    po.orders.forEach(function (o, i) {
      t += (i + 1) + '. ' + o.buyer + ' — ' + orderLines(o).map(function (l) { return l.name + ' ' + l.q; }).join(', ') + ' — ' + rp(orderTotal(o)) +
        (o.paid ? ' ✅' : ' ❌ belum bayar') + (o.delivery === 'ambil' ? ' — ambil' : o.address ? ' — ' + o.address : '') + '\n';
    });
    t += '\nOmzet: ' + rp(s.omzet) + ' · Sudah masuk: ' + rp(s.paidAmt);
    return t;
  }
  function produksiText(po) {
    var s = poStats(po), t = 'Produksi ' + po.name + ':\n';
    Object.keys(s.prod).forEach(function (pid) { var p = product(pid); t += '• ' + (p ? p.name : '?') + ': ' + s.prod[pid] + '\n'; });
    return t;
  }
  function billText(o) {
    var t = 'Halo kak ' + o.buyer + ' 🙏\nIni rekap pesanannya:\n';
    orderLines(o).forEach(function (l) { t += '• ' + l.name + ' x' + l.q + ' = ' + rp(l.sub) + '\n'; });
    t += '\n*Total: ' + rp(orderTotal(o)) + '*\n';
    if (o.paid) t += '\nPembayaran sudah kami terima, terima kasih! 😊';
    else t += '\n' + (db.settings.bank ? 'Transfer ke:\n' + db.settings.bank : 'Info pembayaran menyusul ya kak.') + '\nMohon kirim bukti transfer ya kak. Terima kasih!';
    return t;
  }
  function sendBill(o) {
    var ph = normPhone(o.phone);
    window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(billText(o)), '_blank', 'noopener');
    if (!db.settings.bank && !o.paid) toast('Tips: isi info rekening di Setelan supaya masuk ke tagihan.');
  }

  function canAdd(po, n) {
    if (isPro()) return true;
    var lim = C.FREE_ORDER_LIMIT || 20;
    if (po.orders.length + n <= lim) return true;
    openSheet('Batas paket gratis', '<p>Paket gratis maksimal <b>' + lim + ' pesanan per PO</b>. PO ini sudah punya ' + po.orders.length + '.</p>' +
      upsellHtml() + '<button class="btn ghost block" id="toLic">Saya sudah punya kode lisensi</button>');
    $('#toLic').onclick = function () { closeSheet(); location.hash = '#/setelan'; };
    return false;
  }
  function upsellHtml() {
    return '<div class="upsell"><p>Pro: pesanan tanpa batas + 300 baca AI per bulan.</p><a class="btn" href="' + esc(C.BUY_URL || '../#harga') + '" target="_blank" rel="noopener">Lihat paket Pro</a></div>';
  }

  // ---------- edit pesanan ----------
  function editOrder(po, o) {
    var isNew = !o;
    o = o || { id: uid(), buyer: '', phone: '', items: {}, paid: false, done: false, delivery: 'belum', address: '', note: '' };
    if (!db.products.length) { toast('Isi daftar produk dulu.'); location.hash = '#/produk'; return; }
    var h = '<label class="f">Nama pembeli<input id="eName" maxlength="60" value="' + esc(o.buyer) + '"></label>' +
      '<label class="f">No. WA (untuk kirim tagihan)<input id="ePhone" inputmode="tel" maxlength="20" placeholder="08…" value="' + esc(o.phone) + '"></label>' +
      '<div class="section-title" style="margin-top:4px">Pesanan</div>';
    db.products.forEach(function (p) {
      h += '<div class="qty-row"><span class="nm">' + esc(p.name) + '<span class="pr">' + rp(p.price) + '</span></span><div class="stepper">' +
        '<button type="button" data-step="-1" data-p="' + p.id + '" aria-label="Kurangi ' + esc(p.name) + '">−</button>' +
        '<input type="number" min="0" inputmode="numeric" data-q="' + p.id + '" value="' + (o.items[p.id] || 0) + '" aria-label="Jumlah ' + esc(p.name) + '">' +
        '<button type="button" data-step="1" data-p="' + p.id + '" aria-label="Tambah ' + esc(p.name) + '">+</button></div></div>';
    });
    h += '<div style="margin-top:14px"></div>' +
      '<label class="check"><input type="checkbox" id="ePaid"' + (o.paid ? ' checked' : '') + '> Sudah bayar</label>' +
      '<label class="f">Pengiriman<select id="eDel"><option value="belum">Belum jelas</option><option value="kirim">Dikirim</option><option value="ambil">Ambil sendiri</option></select></label>' +
      '<label class="f">Alamat<input id="eAddr" maxlength="200" value="' + esc(o.address) + '"></label>' +
      '<label class="check"><input type="checkbox" id="eDone"' + (o.done ? ' checked' : '') + '> Sudah dikirim / diambil</label>' +
      '<label class="f">Catatan<textarea id="eNote" rows="2" maxlength="200">' + esc(o.note) + '</textarea></label>' +
      '<button class="btn block" id="eSave">Simpan</button>' +
      (isNew ? '' : '<button class="btn danger block" style="margin-top:8px" id="eDel2">Hapus pesanan ini</button>');
    var body = openSheet(isNew ? 'Tambah pesanan' : 'Ubah pesanan', h);
    $('#eDel', body).value = o.delivery || 'belum';
    $$('[data-step]', body).forEach(function (b) {
      b.onclick = function () { var inp = $('[data-q="' + b.getAttribute('data-p') + '"]', body); inp.value = Math.max(0, (parseInt(inp.value, 10) || 0) + Number(b.getAttribute('data-step'))); };
    });
    $('#eSave', body).onclick = function () {
      var name = $('#eName').value.trim();
      if (!name) { toast('Nama pembeli belum diisi'); $('#eName').focus(); return; }
      o.buyer = name; o.phone = $('#ePhone').value.trim(); o.paid = $('#ePaid').checked; o.done = $('#eDone').checked;
      o.delivery = $('#eDel').value; o.address = $('#eAddr').value.trim(); o.note = $('#eNote').value.trim();
      o.items = {};
      $$('[data-q]', body).forEach(function (inp) { var q = parseInt(inp.value, 10) || 0; if (q > 0) o.items[inp.getAttribute('data-q')] = q; });
      if (o.address && o.delivery === 'belum') o.delivery = 'kirim';
      if (isNew) po.orders.push(o);
      save(); closeSheet(); route();
    };
    var d2 = $('#eDel2', body);
    if (d2) d2.onclick = function () {
      if (!confirm('Hapus pesanan ' + o.buyer + '?')) return;
      po.orders = po.orders.filter(function (x) { return x !== o; }); save(); closeSheet(); route();
    };
  }

  // ---------- tempel chat ----------
  function pasteSheet(po, prefill) {
    if (!db.products.length) { toast('Isi daftar produk dulu supaya chat bisa dibaca.'); location.hash = '#/produk'; return; }
    var h = '<p class="small muted" style="margin-top:0">Di WhatsApp: tekan lama pesan → pilih beberapa pesan → <b>Salin</b>. Atau ⋮ → Lainnya → <b>Ekspor chat</b> (tanpa media), buka file-nya, salin semua.</p>' +
      '<textarea class="inp mono" id="chatIn" rows="10" placeholder="Tempel chat di sini…">' + esc(prefill || '') + '</textarea>' +
      '<label class="f" style="margin-top:10px">Nama kamu di chat <span class="muted small">(pesanmu diabaikan)</span><input id="sellerIn" maxlength="40" value="' + esc(db.settings.seller) + '"></label>' +
      '<div id="pasteMsg"></div>' +
      '<button class="btn block" id="aiBtn">✨ Baca dengan AI</button>' +
      '<button class="btn ghost block" style="margin-top:8px" id="ruleBtn">Baca tanpa AI (offline)</button>' +
      '<div id="pasteOut"></div>';
    var body = openSheet('Tempel chat order', h);
    if (!prefill) setTimeout(function () { $('#chatIn').focus(); }, 60);
    function readInputs() {
      var chat = $('#chatIn').value;
      var seller = $('#sellerIn').value.trim();
      if (seller !== db.settings.seller) { db.settings.seller = seller; save(); }
      if (!chat.trim()) { msg('err', 'Chat masih kosong.'); return null; }
      return { chat: chat, seller: seller };
    }
    function msg(kind, text) { $('#pasteMsg').innerHTML = text ? '<div class="banner ' + kind + '">' + text + '</div>' : ''; }
    $('#ruleBtn', body).onclick = function () {
      var x = readInputs(); if (!x) return;
      msg('', '');
      var r = window.RekapParser.parse(x.chat, db.products, x.seller);
      showPreview(po, r, 'Dibaca tanpa AI. Periksa lagi hasilnya, terutama chat yang berantakan.');
    };
    $('#aiBtn', body).onclick = function () {
      var x = readInputs(); if (!x) return;
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> AI sedang membaca…';
      msg('', '');
      aiParse(x.chat, x.seller).then(function (r) {
        btn.disabled = false; btn.innerHTML = '✨ Baca dengan AI';
        if (r.ok) {
          var q = r.quota ? ' Kuota AI: ' + r.quota.used + '/' + r.quota.limit + (r.quota.pro ? ' bulan ini.' : ' hari ini.') : '';
          showPreview(po, r, (r.demo ? 'Mode DEMO: AI disimulasikan dengan pembaca pola.' : 'Dibaca oleh AI.') + q);
        } else {
          var t = errText(r);
          msg(r.error === 'free_quota' || r.error === 'quota' ? 'warn' : 'err', t + (r.error === 'free_quota' ? upsellHtml() : ''));
        }
      });
    };
  }

  function errText(r) {
    switch (r.error) {
      case 'free_quota': return 'Kuota AI gratis hari ini sudah habis (' + r.limit + '×). Pakai <b>Baca tanpa AI</b>, atau upgrade ke Pro.';
      case 'quota': return 'Kuota AI Pro bulan ini habis (' + r.limit + '×). Pakai <b>Baca tanpa AI</b> dulu.';
      case 'expired': return 'Lisensi sudah habis masa aktifnya. Perpanjang di halaman paket Pro.';
      case 'device': case 'max_devices': return 'Kode lisensi ini belum aktif di HP ini (maks. 2 HP). Buka Setelan → Aktifkan.';
      case 'invalid': return 'Kode lisensi tidak dikenal. Cek lagi di Setelan.';
      case 'network': return 'Tidak ada koneksi internet. Pakai <b>Baca tanpa AI</b>.';
      default: return 'AI sedang sibuk atau gagal membaca. Coba lagi sebentar, atau pakai <b>Baca tanpa AI</b>.';
    }
  }

  function aiParse(chat, seller) {
    var products = db.products.map(function (p) { return { name: p.name, price: p.price, aliases: p.aliases || [] }; });
    if (demoMode()) {
      return new Promise(function (res) {
        setTimeout(function () { var r = window.RekapParser.parse(chat, db.products, seller); r.ok = true; r.demo = true; res(r); }, 900);
      });
    }
    var body = { type: 'ai_parse', chat: chat, products: products, seller: seller, license: isPro() ? db.settings.license : '', device_id: db.deviceId };
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
    return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'network' }; })
      .then(function (r) { clearTimeout(t); return r; });
  }

  function showPreview(po, r, note) {
    var out = $('#pasteOut');
    if (!out) return;
    var orders = (r.orders || []).map(function (o) {
      var items = {}, unknown = [];
      (o.items || []).forEach(function (it) { var p = productByName(it.product); if (p) items[p.id] = (items[p.id] || 0) + (it.qty || 0); else unknown.push(it.product); });
      return { buyer: o.buyer, phone: o.phone || '', paid: !!o.paid, delivery: o.delivery || 'belum', address: o.address || '', note: [o.note].concat(unknown.length ? ['produk tak dikenal: ' + unknown.join(', ')] : []).filter(Boolean).join('; '), items: items };
    });
    var h = '<div class="banner info" style="margin-top:14px">' + esc(note) + '</div>';
    if (!orders.length) h += '<div class="empty">Tidak ada pesanan yang terbaca. Pastikan nama produk di chat ada di daftar Produk (tambahkan nama lain/singkatan).</div>';
    else {
      h += '<div class="section-title">' + orders.length + ' pembeli terbaca</div><div class="preview">';
      orders.forEach(function (o, i) {
        var ex = po.orders.find(function (x) { return normName(x.buyer) === normName(o.buyer); });
        var lines = Object.keys(o.items).map(function (pid) { var q = o.items[pid]; return esc(product(pid).name) + ' ' + (q > 0 ? '× ' + q : '<b style="color:var(--red)">' + q + '</b>'); });
        h += '<label class="ord"><input type="checkbox" checked data-i="' + i + '"><div><div class="ord-name">' + esc(o.buyer) +
          (ex ? ' <span class="small" style="color:var(--warn)">· digabung ke pesanan yang ada</span>' : '') + '</div>' +
          '<div class="ord-items">' + (lines.join(', ') || '<span class="muted">tanpa item</span>') + '</div>' +
          '<div class="small muted">' + [o.paid ? '✓ sudah bayar' : '', o.delivery === 'ambil' ? 'ambil sendiri' : o.address ? 'kirim: ' + esc(o.address) : '', o.phone ? '📞 ' + esc(o.phone) : '', o.note ? '📝 ' + esc(o.note) : ''].filter(Boolean).join(' · ') + '</div></div></label>';
      });
      h += '</div>';
    }
    if (r.unclear && r.unclear.length) {
      h += '<div class="section-title">👀 Perlu kamu balas/cek</div>';
      r.unclear.forEach(function (u) { h += '<div class="card small"><b>' + esc(u.buyer) + ':</b> <span class="muted">' + esc(u.text) + '</span></div>'; });
    }
    if (orders.length) h += '<button class="btn green block" id="applyBtn">Masukkan ke PO</button>';
    out.innerHTML = h;
    var ab = $('#applyBtn');
    if (ab) {
      ab.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
      ab.onclick = function () {
        var picked = $$('[data-i]', out).filter(function (c) { return c.checked; }).map(function (c) { return orders[+c.getAttribute('data-i')]; });
        var newCount = picked.filter(function (o) { return !po.orders.some(function (x) { return normName(x.buyer) === normName(o.buyer); }); }).length;
        if (!canAdd(po, newCount)) return;
        var added = 0, merged = 0;
        picked.forEach(function (o) {
          var ex = po.orders.find(function (x) { return normName(x.buyer) === normName(o.buyer); });
          if (!ex) {
            ex = { id: uid(), buyer: o.buyer, phone: '', items: {}, paid: false, done: false, delivery: 'belum', address: '', note: '' };
            po.orders.push(ex); added++;
          } else merged++;
          Object.keys(o.items).forEach(function (pid) { ex.items[pid] = Math.max(0, (ex.items[pid] || 0) + o.items[pid]); if (!ex.items[pid]) delete ex.items[pid]; });
          if (o.paid) ex.paid = true;
          if (o.delivery !== 'belum') ex.delivery = o.delivery;
          if (o.address) ex.address = o.address;
          if (o.phone) ex.phone = o.phone;
          if (o.note) ex.note = ex.note ? ex.note + '; ' + o.note : o.note;
        });
        save(); closeSheet();
        location.replace('#/po/' + po.id + '/pesanan'); route();
        toast('✓ ' + added + ' pesanan baru' + (merged ? ', ' + merged + ' digabung' : ''));
      };
    }
  }

  // ---------- PRODUK ----------
  function renderProducts() {
    setBar('Produk & harga', false); setTab('produk');
    var h = '<p class="muted small" style="margin-top:0">Isi nama lain/singkatan yang sering dipakai pembeli (mis. <i>brownis, putsal</i>) supaya chat lebih mudah dibaca.</p><div class="card" id="plist">';
    if (!db.products.length) h += '<div class="empty" style="padding:20px">Belum ada produk.</div>';
    db.products.forEach(function (p) {
      h += '<div class="prod-row" data-id="' + p.id + '">' +
        '<input data-k="name" maxlength="60" placeholder="Nama produk" value="' + esc(p.name) + '" aria-label="Nama produk">' +
        '<input data-k="price" inputmode="numeric" placeholder="Harga" value="' + (p.price || '') + '" aria-label="Harga">' +
        '<button class="del" data-del="' + p.id + '" aria-label="Hapus ' + esc(p.name) + '">🗑</button>' +
        '<input class="alias" data-k="aliases" maxlength="200" placeholder="Nama lain, pisahkan koma (opsional)" value="' + esc((p.aliases || []).join(', ')) + '" aria-label="Nama lain"></div>';
    });
    h += '</div><button class="btn green block" id="addProd">+ Tambah produk</button>' + footer();
    view.innerHTML = h;
    $('#addProd').onclick = function () { db.products.push({ id: uid(), name: '', price: 0, aliases: [] }); save(); renderProducts(); var r = $$('.prod-row'); var l = r[r.length - 1]; if (l) $('input', l).focus(); };
    $$('.prod-row input').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var p = product(inp.closest('.prod-row').getAttribute('data-id')); if (!p) return;
        var k = inp.getAttribute('data-k');
        if (k === 'name') p.name = inp.value.trim();
        else if (k === 'price') { p.price = parseInt(inp.value.replace(/[^\d]/g, ''), 10) || 0; inp.value = p.price || ''; }
        else p.aliases = inp.value.split(',').map(function (a) { return a.trim(); }).filter(Boolean);
        save(); toast('✓ Tersimpan');
      });
    });
    $$('[data-del]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del'), p = product(id);
        var used = db.pos.some(function (po) { return po.orders.some(function (o) { return o.items[id]; }); });
        if (!confirm('Hapus produk "' + (p.name || 'tanpa nama') + '"?' + (used ? '\nProduk ini sudah dipakai di pesanan; jumlahnya akan tampil sebagai "(produk dihapus)".' : ''))) return;
        db.products = db.products.filter(function (x) { return x.id !== id; }); save(); renderProducts();
      };
    });
  }
  // buang produk kosong saat pindah halaman
  window.addEventListener('hashchange', function () {
    var before = db.products.length;
    db.products = db.products.filter(function (p) { return p.name; });
    if (db.products.length !== before) save();
  });

  // ---------- SETELAN ----------
  function renderSettings() {
    setBar('Setelan', false); setTab('setelan');
    var L = db.settings.licInfo, pro = isPro();
    var h = '<div class="section-title" style="margin-top:0">Toko</div><div class="card">' +
      '<label class="f">Nama kamu di grup/chat WA<input id="sSeller" maxlength="40" value="' + esc(db.settings.seller) + '" placeholder="mis. Dapur Bunda"></label>' +
      '<p class="hint">Pesan dari nama ini diabaikan saat membaca chat.</p>' +
      '<label class="f">Info pembayaran di tagihan<textarea id="sBank" rows="3" maxlength="300" placeholder="mis. BCA 1234567890 a.n. Siti / QRIS: link">' + esc(db.settings.bank) + '</textarea></label></div>';
    h += '<div class="section-title">Paket</div><div class="card">';
    if (pro) {
      h += '<p style="margin-top:0">⭐ <b>Pro aktif</b>' + (L.nama ? ' atas nama ' + esc(L.nama) : '') + (L.until ? '<br><span class="small muted">Berlaku sampai ' + new Date(L.until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '</span>' : '') + '</p>' +
        '<p class="small muted">Kode: ' + esc(db.settings.license) + '</p><button class="btn ghost sm" id="sUnlic">Lepas lisensi dari HP ini</button>';
    } else {
      h += '<p style="margin-top:0">Paket <b>Gratis</b>: maks. ' + (C.FREE_ORDER_LIMIT || 20) + ' pesanan per PO, 3 baca AI per hari.</p>' +
        '<label class="f">Kode lisensi Pro<input id="sLic" maxlength="20" placeholder="RPO-XXXX-XXXX" autocapitalize="characters" value="' + esc(db.settings.license) + '"></label>' +
        '<div id="licMsg"></div><button class="btn green block" id="sActivate">Aktifkan</button>' + upsellHtml();
    }
    h += '</div>';
    h += '<div class="section-title">Data</div><div class="card"><p class="small muted" style="margin-top:0">Semua data tersimpan di HP ini saja. Unduh cadangan secara berkala, terutama sebelum ganti HP atau hapus data browser.</p>' +
      '<div class="row"><button class="btn ghost sm" id="sBackup">⬇️ Unduh cadangan</button><label class="btn ghost sm">⬆️ Pulihkan<input type="file" id="sRestore" accept=".json,application/json" hidden></label></div></div>';
    h += footer();
    view.innerHTML = h;

    $('#sSeller').onchange = function () { db.settings.seller = this.value.trim(); save(); toast('✓ Tersimpan'); };
    $('#sBank').onchange = function () { db.settings.bank = this.value.trim(); save(); toast('✓ Tersimpan'); };
    var act = $('#sActivate');
    if (act) act.onclick = function () {
      var code = $('#sLic').value.trim().toUpperCase();
      if (!code) return;
      act.disabled = true; act.innerHTML = '<span class="spin"></span> Memeriksa…';
      activate(code).then(function (r) {
        act.disabled = false; act.textContent = 'Aktifkan';
        if (r.ok) { db.settings.license = code; db.settings.licInfo = { nama: r.nama || '', paket: r.paket || '', until: r.until || '' }; save(); toast('⭐ Pro aktif!'); renderSettings(); }
        else $('#licMsg').innerHTML = '<div class="banner err">' + errText(r).replace('Buka Setelan → Aktifkan.', '') + (r.error === 'max_devices' ? ' Kode ini sudah dipakai di 2 HP. Hubungi penjual untuk reset.' : '') + '</div>';
      });
    };
    var un = $('#sUnlic');
    if (un) un.onclick = function () { if (confirm('Lepas lisensi dari HP ini? Kamu bisa mengaktifkan lagi nanti.')) { db.settings.licInfo = null; save(); renderSettings(); } };
    $('#sBackup').onclick = function () {
      var blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rekap-po-cadangan-' + today() + '.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    };
    $('#sRestore').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var d = JSON.parse(rd.result);
          if (!d || !Array.isArray(d.products) || !Array.isArray(d.pos)) throw 0;
          if (!confirm('Ganti semua data di HP ini dengan cadangan (' + d.pos.length + ' PO, ' + d.products.length + ' produk)?')) return;
          d.deviceId = db.deviceId; db = d; save(); toast('✓ Data dipulihkan'); location.hash = '#/';
        } catch (e) { toast('File cadangan tidak valid'); }
      };
      rd.readAsText(f);
    };
  }

  function activate(code) {
    if (demoMode()) return Promise.resolve(code === 'DEMO' ? { ok: true, nama: 'Demo', paket: 'tahunan', until: '' } : { ok: false, error: 'invalid' });
    return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'license', license: code, device_id: db.deviceId }) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'network' }; });
  }

  // ---------- start ----------
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  route();
})();
