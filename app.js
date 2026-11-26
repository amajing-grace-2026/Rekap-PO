/* Rekap PO — landing page: demo rekap + waitlist + pelacakan sederhana */
(function () {
  'use strict';
  var C = window.REKAP_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- util ----------
  function store(kind) {
    try { return window[kind]; } catch (e) { return null; }
  }
  function sGet(kind, k) { try { var s = store(kind); return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function sSet(kind, k, v) { try { var s = store(kind); if (s) s.setItem(k, v); } catch (e) {} }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rp(n) { return 'Rp' + Math.round(n).toLocaleString('id-ID'); }
  function rpShort(n) { return n >= 1000 ? 'Rp' + (n / 1000).toLocaleString('id-ID') + ' rb' : rp(n); }

  // ---------- isi teks dari config ----------
  if (C.APP_NAME) {
    $$('[data-app-name]').forEach(function (el) { el.textContent = C.APP_NAME; });
  }
  var prices = {
    early: C.PRICE_EARLY || 49000,
    monthly: C.PRICE_MONTHLY || 29000
  };
  prices['yearly-normal'] = prices.monthly * 12;
  $$('[data-price]').forEach(function (el) { el.textContent = rpShort(prices[el.getAttribute('data-price')]); });
  $$('[data-slots]').forEach(function (el) { el.textContent = C.EARLY_SLOTS || 100; });
  $$('[data-free-limit]').forEach(function (el) { el.textContent = C.FREE_ORDER_LIMIT || 20; });

  // ---------- pelacakan ----------
  var vid = sGet('localStorage', 'rp_vid');
  if (!vid) {
    vid = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    sSet('localStorage', 'rp_vid', vid);
  }
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var params = new URLSearchParams(location.search);
  var utm = {};
  UTM_KEYS.forEach(function (k) {
    var v = params.get(k) || sGet('sessionStorage', 'rp_' + k) || '';
    if (params.get(k)) sSet('sessionStorage', 'rp_' + k, v);
    utm[k] = v.slice(0, 80);
  });
  var device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop';

  function payload(type, extra) {
    var p = { type: type, vid: vid, ts: new Date().toISOString(), device: device, ref: (document.referrer || '').slice(0, 120) };
    UTM_KEYS.forEach(function (k) { p[k] = utm[k]; });
    for (var k in extra) p[k] = extra[k];
    return p;
  }
  function track(event, detail) {
    var p = payload('event', { event: event, detail: detail || '' });
    if (!C.WAITLIST_URL) { console.info('[track]', event, detail || ''); return; }
    var body = JSON.stringify(p);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(C.WAITLIST_URL, new Blob([body], { type: 'text/plain' }))) return;
    } catch (e) {}
    try { fetch(C.WAITLIST_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }); } catch (e) {}
  }

  // Meta Pixel (opsional)
  function fbq() { if (window.fbq) window.fbq.apply(window, arguments); }
  if (C.META_PIXEL_ID) {
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    fbq('init', C.META_PIXEL_ID);
    fbq('track', 'PageView');
  }

  if (!sGet('sessionStorage', 'rp_viewed')) {
    sSet('sessionStorage', 'rp_viewed', '1');
    track('view');
  }
  // Seberapa jauh halaman dibaca
  var seen = {};
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        var id = en.target.id || en.target.className.split(' ')[0];
        if (en.isIntersecting && !seen[id]) { seen[id] = 1; track('section', id); }
      });
    }, { threshold: 0.4 });
    ['#demo', '#harga'].forEach(function (s) { var el = $(s); if (el) io.observe(el); });
  }

  // ---------- DEMO: pembaca chat ----------
  var SAMPLE_CHAT = [
    '[08.02, 27/11/2026] Rina Sawojajar: Kak brownies 2 sama nastar 1 ya',
    '[08.05, 27/11/2026] Dapur Bunda: Siap kak 🙏',
    '[08.11, 27/11/2026] Mama Kenzo: aku kastengel 3 toples',
    '[08.11, 27/11/2026] Mama Kenzo: kirim ke Jl. Danau Toba 12 Sawojajar',
    '[08.20, 27/11/2026] Bu Wati RT 5: nastar dua kak, udah tf ya',
    '[08.34, 27/11/2026] Rina Sawojajar: eh browniesnya tambah 1 deh',
    '[09.02, 27/11/2026] Dewi: 2 putri salju 1 nastar, ambil sendiri',
    '[09.15, 27/11/2026] Pak Hadi: brownis 1 kastengel 1',
    'alamat: Perum Griya Shanti B3',
    '[09.40, 27/11/2026] Mama Kenzo: kak nastar 1 juga ya, sudah transfer',
    '[10.01, 27/11/2026] Dewi: putri salju nya ga jadi 1 ya kak',
    '[10.12, 27/11/2026] Sinta: mau tanya kak, kapan dikirim?'
  ].join('\n');
  var SAMPLE_PRODUCTS = [
    'Brownies = 85000, brownis, browni',
    'Nastar = 95000',
    'Kastengel = 100000, kaastengel, kastangel, castengel',
    'Putri salju = 90000, putsal'
  ].join('\n');

  var NUM_WORDS = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, selusin: 12 };
  var RE_TS = [
    /^\[\d{1,2}[.:]\d{2}(?:[.:]\d{2})?,\s*\d{1,2}\/\d{1,2}\/\d{2,4}\]\s*/,            // [08.12, 27/11/2026]
    /^\[\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}[.:]\d{2}(?:[.:]\d{2})?(?:\s?[AP]M)?\]\s*/i, // [27/11/2026 08.12]
    /^\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}[.:]\d{2}(?:\s?[AP]M)?\s*-\s*/i              // 27/11/26 08.12 - (ekspor)
  ];
  var NOT_SENDER = /^(alamat|catatan|note|notes|kirim|pesanan|order|total)$/i;
  var RE_CANCEL = /\b(ga|gak|nggak|ngga|enggak|tidak|ndak|gk|g)\s*jadi\b|\bbatal|\bcancel/;
  var RE_SET = /(^|\s)jadi\s/;
  var RE_PAID = /\b(udah|sudah|sdh|udh|dah|uda|telah)\s*(di)?\s*(tf|transfer|trf|bayar|tranfer)|\blunas\b|bukti\s*(tf|transfer)/;
  var RE_PICKUP = /ambil\s*sendiri|ambil\s*(di|ke)\s|pick\s*up|pickup/;
  var RE_ADDR = /(dikirim\s*ke|kirim(in|kan)?\s*ke|antar(in|kan)?\s*ke|alamat(nya)?)\s*:?\s*([^\n]+)/;

  function parseProducts(txt) {
    var list = [];
    txt.split('\n').forEach(function (line) {
      var m = line.match(/^\s*([^=]+?)\s*=\s*([\d.,]+)\s*(?:,(.*))?$/);
      if (!m) return;
      var name = m[1].trim();
      var price = parseInt(m[2].replace(/[.,]/g, ''), 10) || 0;
      var aliases = [name].concat((m[3] || '').split(',')).map(function (a) { return a.trim().toLowerCase(); }).filter(Boolean);
      list.push({ name: name, price: price, aliases: aliases });
    });
    return list;
  }

  function splitMessages(txt, seller) {
    var lines = txt.replace(/\r/g, '').split('\n');
    var hasTs = lines.some(function (l) { return RE_TS.some(function (r) { return r.test(l); }); });
    var msgs = [], cur = null, sellerL = (seller || '').trim().toLowerCase();
    lines.forEach(function (raw) {
      var line = raw.replace(/[‎‏‪-‮]/g, '').trim();
      if (!line) return;
      var rest = null;
      if (hasTs) {
        for (var i = 0; i < RE_TS.length; i++) {
          if (RE_TS[i].test(line)) { rest = line.replace(RE_TS[i], ''); break; }
        }
      } else {
        rest = line.replace(/^\d+[.)]\s*/, '');
      }
      var m = rest !== null ? rest.match(/^([^:]{1,40}?):\s*(.*)$/) : null;
      if (m && !NOT_SENDER.test(m[1].trim())) {
        cur = { sender: m[1].trim(), text: m[2] };
        cur.isSeller = sellerL && cur.sender.toLowerCase() === sellerL;
        msgs.push(cur);
      } else if (!hasTs && rest !== null && !cur) {
        // daftar tanpa nama, mis. "Rina - brownies 2"
        var d = rest.match(/^([^\-–]{1,30}?)\s*[-–]\s*(.+)$/);
        if (d) { cur = { sender: d[1].trim(), text: d[2] }; msgs.push(cur); }
      } else if (cur) {
        cur.text += '\n' + line;
      }
    });
    return msgs;
  }

  function findTokens(text, products) {
    var toks = [], taken = [];
    var all = [];
    products.forEach(function (p, pi) {
      p.aliases.forEach(function (a) { all.push({ a: a, pi: pi }); });
    });
    all.sort(function (x, y) { return y.a.length - x.a.length; });
    all.forEach(function (o) {
      var re = new RegExp('(^|[^a-z])(' + o.a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*') + ')[a-z]*', 'g');
      var m;
      while ((m = re.exec(text))) {
        var start = m.index + m[1].length, end = m.index + m[0].length;
        var overlap = taken.some(function (t) { return start < t[1] && end > t[0]; });
        if (!overlap) { taken.push([start, end]); toks.push({ t: 'P', pi: o.pi, pos: start }); }
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    var reN = /(^|[^a-z0-9])(\d{1,3}|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|selusin)(?=$|[^a-z0-9])/g, n;
    while ((n = reN.exec(text))) {
      var pos = n.index + n[1].length;
      var inside = taken.some(function (t) { return pos >= t[0] && pos < t[1]; });
      if (!inside) toks.push({ t: 'Q', v: NUM_WORDS[n[2]] || parseInt(n[2], 10), pos: pos });
    }
    return toks.sort(function (a, b) { return a.pos - b.pos; });
  }

  function parseOrderText(text, products) {
    var t = text.toLowerCase();
    var info = { items: {}, paid: RE_PAID.test(t), pickup: RE_PICKUP.test(t), address: '', mode: 'add' };
    var am = t.match(RE_ADDR);
    if (am && am.index + am[0].length <= text.length) {
      info.address = text.substr(am.index + am[0].length - am[5].length, am[5].length).trim();
      t = t.slice(0, am.index);
    }
    t = t.replace(/(\d+)\s*(x|pcs|pc|bks|box|toples|tpls|tples|porsi|pack|pak|biji|loyang|kotak)\b/g, '$1')
      .replace(/\bx\s*(\d+)/g, '$1');
    if (RE_CANCEL.test(t)) info.mode = 'cancel';
    else if (RE_SET.test(t)) info.mode = 'set';
    var toks = findTokens(t, products);
    if (!toks.length) return info;
    var before = toks[0].t === 'Q';
    toks.forEach(function (tk, i) {
      if (tk.t !== 'P') return;
      var q = 1, nb = before ? toks[i - 1] : toks[i + 1];
      if (nb && nb.t === 'Q' && !nb.used) { q = nb.v; nb.used = true; }
      info.items[tk.pi] = (info.items[tk.pi] || 0) + q;
    });
    return info;
  }

  function rekap(chat, prodTxt, seller) {
    var products = parseProducts(prodTxt);
    var msgs = splitMessages(chat, seller);
    var buyers = {}, order = [], unclear = [];
    msgs.forEach(function (m) {
      if (m.isSeller) return;
      var info = parseOrderText(m.text, products);
      var key = m.sender.toLowerCase();
      var hasItems = Object.keys(info.items).length > 0;
      if (!buyers[key]) {
        if (!hasItems && !info.paid && !info.address && !info.pickup) { unclear.push(m); return; }
        buyers[key] = { name: m.sender, items: {}, paid: false, address: '', pickup: false };
        order.push(key);
      }
      var b = buyers[key];
      Object.keys(info.items).forEach(function (pi) {
        var q = info.items[pi], cur = b.items[pi] || 0;
        if (info.mode === 'cancel') b.items[pi] = Math.max(0, cur - q);
        else if (info.mode === 'set') b.items[pi] = q;
        else b.items[pi] = cur + q;
      });
      if (info.paid) b.paid = true;
      if (info.address) b.address = info.address;
      if (info.pickup) b.pickup = true;
      if (!hasItems && !info.paid && !info.address && !info.pickup) unclear.push(m);
    });
    var prod = products.map(function () { return 0; });
    var list = order.map(function (k) {
      var b = buyers[k], total = 0, lines = [];
      Object.keys(b.items).forEach(function (pi) {
        var q = b.items[pi]; if (!q) return;
        var p = products[pi];
        prod[pi] += q; total += q * p.price;
        lines.push({ name: p.name, q: q, sub: q * p.price });
      });
      b.lines = lines; b.total = total;
      return b;
    }).filter(function (b) { return b.lines.length; });
    return { products: products, buyers: list, prod: prod, unclear: unclear };
  }

  function billText(b) {
    var t = 'Halo kak ' + b.name + ' 🙏\nIni rekap pesanan PO-nya:\n';
    b.lines.forEach(function (l) { t += '• ' + l.name + ' x' + l.q + ' = ' + rp(l.sub) + '\n'; });
    t += '\n*Total: ' + rp(b.total) + '*\n';
    if (b.paid) t += '\nPembayaran sudah kami terima, terima kasih! 😊';
    else t += '\nTransfer ke: [isi rekening / QRIS kamu]\nMohon kirim bukti transfer ya kak. Terima kasih!';
    return t;
  }

  function summaryText(r) {
    var t = 'REKAP PO\n\nProduksi:\n';
    r.products.forEach(function (p, i) { if (r.prod[i]) t += '• ' + p.name + ': ' + r.prod[i] + '\n'; });
    t += '\nPesanan:\n';
    r.buyers.forEach(function (b, i) {
      t += (i + 1) + '. ' + b.name + ' — ' + b.lines.map(function (l) { return l.name + ' ' + l.q; }).join(', ') +
        ' — ' + rp(b.total) + (b.paid ? ' (LUNAS)' : ' (belum bayar)') +
        (b.pickup ? ' — ambil sendiri' : b.address ? ' — kirim: ' + b.address : '') + '\n';
    });
    return t;
  }

  var lastResult = null;
  function render(r) {
    var out = $('#out');
    if (!r.buyers.length) {
      out.innerHTML = '<div class="empty">Belum ada pesanan yang terbaca. Pastikan nama produk di chat sama dengan daftar produk.</div>';
      return;
    }
    var items = r.prod.reduce(function (a, b) { return a + b; }, 0);
    var omzet = r.buyers.reduce(function (a, b) { return a + b.total; }, 0);
    var unpaid = r.buyers.filter(function (b) { return !b.paid; }).length;
    var h = '<div class="stats">' +
      '<div class="stat"><b>' + r.buyers.length + '</b><span>pembeli</span></div>' +
      '<div class="stat"><b>' + items + '</b><span>item</span></div>' +
      '<div class="stat"><b>' + (omzet >= 1e6 ? 'Rp' + (Math.round(omzet / 1e5) / 10).toLocaleString('id-ID') + ' jt' : rpShort(omzet)) + '</b><span>omzet</span></div></div>';
    h += '<h4>🧁 Total yang harus diproduksi</h4><div class="chips">';
    r.products.forEach(function (p, i) { if (r.prod[i]) h += '<span class="chip">' + esc(p.name) + ' · ' + r.prod[i] + '</span>'; });
    h += '</div>';
    h += '<h4>🧾 Pesanan per pembeli <span class="muted small">(' + unpaid + ' belum bayar)</span></h4><div class="orders">';
    r.buyers.forEach(function (b, i) {
      var ship = b.pickup ? '<span class="tag">🏠 Ambil sendiri</span>' :
        b.address ? '<span class="tag">🚚 ' + esc(b.address) + '</span>' : '<span class="tag warn">Alamat belum ada</span>';
      h += '<div class="ord"><div class="ord-head"><span class="ord-name">' + esc(b.name) + '</span>' +
        '<span class="ord-total">' + rp(b.total) + '</span></div>' +
        '<div class="ord-items">' + b.lines.map(function (l) { return esc(l.name) + ' × ' + l.q; }).join(', ') + '</div>' +
        '<div class="ord-foot">' + (b.paid ? '<span class="tag paid">✓ Lunas</span>' : '<span class="tag unpaid">Belum bayar</span>') + ship +
        '<a class="tagih" target="_blank" rel="noopener" data-bill="' + i + '" href="https://wa.me/?text=' +
        encodeURIComponent(billText(b)) + '">' + (b.paid ? '📲 Kirim konfirmasi' : '📲 Kirim tagihan') + '</a></div></div>';
    });
    h += '</div>';
    if (r.unclear.length) {
      h += '<h4>👀 Chat yang perlu kamu cek</h4><div class="orders">';
      r.unclear.forEach(function (m) {
        h += '<div class="ord"><span class="ord-name">' + esc(m.sender) + ':</span> <span class="muted">' + esc(m.text) + '</span></div>';
      });
      h += '</div>';
    }
    h += '<div class="out-actions"><button class="btn btn-ghost btn-sm" id="copyBtn">📋 Salin rekap</button></div>';
    h += '<div class="cta-inline"><p>Mau rekap otomatis pakai AI untuk PO berikutnya?</p>' +
      '<button class="btn" data-cta="demo">Kunci harga early-bird ' + rpShort(prices.early) + '/tahun</button></div>';
    out.innerHTML = h;
  }

  var chatIn = $('#chatIn'), prodIn = $('#prodIn'), sellerIn = $('#sellerIn');
  chatIn.value = SAMPLE_CHAT;
  prodIn.value = SAMPLE_PRODUCTS;
  var runs = 0;
  $('#runBtn').addEventListener('click', function () {
    lastResult = rekap(chatIn.value, prodIn.value, sellerIn.value);
    render(lastResult);
    runs++;
    track('demo_run', (chatIn.value === SAMPLE_CHAT ? 'contoh' : 'chat_sendiri') + '|' + lastResult.buyers.length + ' pembeli|#' + runs);
    if (window.innerWidth < 900) $('#out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#clearBtn').addEventListener('click', function () {
    chatIn.value = ''; chatIn.focus();
    $('#out').innerHTML = '<div class="empty">Tempel chat order kamu di kiri, lalu tekan Rekap sekarang.</div>';
  });
  $('#out').addEventListener('click', function (e) {
    if (e.target.id === 'copyBtn' && lastResult) {
      var txt = summaryText(lastResult);
      var done = function () { e.target.textContent = '✓ Tersalin'; setTimeout(function () { e.target.textContent = '📋 Salin rekap'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt); done(); });
      else { fallbackCopy(txt); done(); }
      track('demo_copy');
    }
    var bill = e.target.closest && e.target.closest('[data-bill]');
    if (bill) track('demo_bill');
  });
  function fallbackCopy(t) {
    var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  // ---------- modal waitlist ----------
  var modal = $('#modal'), form = $('#wlForm'), err = $('#wlErr'), lastFocus = null;
  function openModal(cta) {
    lastFocus = document.activeElement;
    var paket = cta === 'gratis' ? 'gratis' : cta === 'bulanan' ? 'bulanan' : 'early';
    form.paket.value = paket;
    $('#mForm').hidden = false; $('#mDone').hidden = true; err.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { form.nama.focus(); }, 30);
    track('cta_click', cta);
    fbq('trackCustom', 'CtaClick', { cta: cta });
  }
  function closeModal() {
    modal.hidden = true; document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cta]');
    if (b) { e.preventDefault(); openModal(b.getAttribute('data-cta')); }
  });
  $('#mClose').addEventListener('click', closeModal);
  $('#mOk').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

  function normWa(v) {
    var d = String(v).replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (d.indexOf('0') === 0) d = '62' + d.slice(1);
    if (d.indexOf('8') === 0) d = '62' + d;
    return /^628\d{7,12}$/.test(d) ? d : '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form;
    var wa = normWa(f.wa.value);
    var miss = !f.nama.value.trim() ? 'Nama belum diisi.' : !wa ? 'Nomor WhatsApp belum benar (contoh: 081234567890).' :
      !f.jualan.value ? 'Pilih jenis jualanmu.' : !f.volume.value ? 'Pilih rata-rata order per PO.' : '';
    if (miss) { err.textContent = miss; err.hidden = false; return; }
    err.hidden = true;
    var data = payload('signup', {
      nama: f.nama.value.trim().slice(0, 60), wa: wa, jualan: f.jualan.value, volume: f.volume.value,
      kota: f.kota.value.trim().slice(0, 40), paket: f.paket.value, demo_runs: runs
    });
    var btn = $('#wlBtn'); btn.disabled = true; btn.textContent = 'Mengirim…';
    var finish = function () {
      btn.disabled = false; btn.textContent = 'Daftar';
      form.reset();
      $('#mForm').hidden = true; $('#mDone').hidden = false;
      var gl = $('#groupLink');
      if (C.TESTER_GROUP_URL) { gl.href = C.TESTER_GROUP_URL; gl.hidden = false; }
      sSet('localStorage', 'rp_signed', '1');
      fbq('track', 'Lead', { content_name: data.paket });
    };
    if (!C.WAITLIST_URL) {
      var arr = []; try { arr = JSON.parse(sGet('localStorage', 'rp_waitlist_local') || '[]'); } catch (x) {}
      arr.push(data); sSet('localStorage', 'rp_waitlist_local', JSON.stringify(arr));
      console.info('[mode uji lokal] pendaftar disimpan di browser:', data);
      setTimeout(finish, 400);
      return;
    }
    fetch(C.WAITLIST_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) })
      .then(finish)
      .catch(function () {
        btn.disabled = false; btn.textContent = 'Daftar';
        err.textContent = 'Gagal mengirim. Periksa koneksi internet lalu coba lagi.'; err.hidden = false;
      });
  });
})();
