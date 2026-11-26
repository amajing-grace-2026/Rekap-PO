/* Pembaca chat berbasis pola (tanpa AI). Dipakai sebagai cadangan saat offline
   atau kuota AI habis. Hasilnya berbentuk sama dengan hasil AI. */
(function () {
  'use strict';
  var NUM_WORDS = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, selusin: 12 };
  var RE_TS = [
    /^\[\d{1,2}[.:]\d{2}(?:[.:]\d{2})?,\s*\d{1,2}\/\d{1,2}\/\d{2,4}\]\s*/,
    /^\[\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}[.:]\d{2}(?:[.:]\d{2})?(?:\s?[AP]M)?\]\s*/i,
    /^\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}[.:]\d{2}(?:\s?[AP]M)?\s*-\s*/i
  ];
  var NOT_SENDER = /^(alamat|catatan|note|notes|kirim|pesanan|order|total|no|hp|wa)$/i;
  var RE_CANCEL = /\b(ga|gak|nggak|ngga|enggak|tidak|ndak|gk|g)\s*jadi\b|\bbatal|\bcancel/;
  var RE_SET = /(^|\s)jadi\s/;
  var RE_PAID = /\b(udah|sudah|sdh|udh|dah|uda|telah)\s*(di)?\s*(tf|transfer|trf|bayar|tranfer)|\blunas\b|bukti\s*(tf|transfer)/;
  var RE_PICKUP = /ambil\s*sendiri|ambil\s*(di|ke)\s|pick\s*up|pickup/;
  var RE_ADDR = /(dikirim\s*ke|kirim(in|kan)?\s*ke|antar(in|kan)?\s*ke|alamat(nya)?)\s*:?\s*([^\n]+)/;
  var RE_PHONE = /(?:\+?62|0)8[\d\s-]{7,14}\d/;

  function aliasesOf(p) {
    return [p.name].concat(p.aliases || []).map(function (a) { return String(a).trim().toLowerCase(); }).filter(Boolean);
  }

  function splitMessages(txt, seller) {
    var lines = String(txt).replace(/\r/g, '').split('\n');
    var hasTs = lines.some(function (l) { return RE_TS.some(function (r) { return r.test(l.trim()); }); });
    var msgs = [], cur = null, sellerL = (seller || '').trim().toLowerCase();
    lines.forEach(function (raw) {
      var line = raw.replace(/[‎‏‪-‮]/g, '').trim();
      if (!line) return;
      var rest = null;
      if (hasTs) {
        for (var i = 0; i < RE_TS.length; i++) if (RE_TS[i].test(line)) { rest = line.replace(RE_TS[i], ''); break; }
      } else rest = line.replace(/^\d+[.)]\s*/, '');
      var m = rest !== null ? rest.match(/^([^:]{1,40}?):\s*(.*)$/) : null;
      if (m && !NOT_SENDER.test(m[1].trim())) {
        cur = { sender: m[1].trim(), text: m[2] };
        cur.isSeller = !!sellerL && cur.sender.toLowerCase() === sellerL;
        msgs.push(cur);
      } else if (!hasTs && rest !== null && /^[^\-–:]{1,30}?\s*[-–]\s*\S/.test(rest)) {
        var d = rest.match(/^([^\-–]{1,30}?)\s*[-–]\s*(.+)$/);
        cur = { sender: d[1].trim(), text: d[2] }; msgs.push(cur);
      } else if (cur) cur.text += '\n' + line;
    });
    return msgs;
  }

  function findTokens(text, products) {
    var toks = [], taken = [], all = [];
    products.forEach(function (p, pi) { aliasesOf(p).forEach(function (a) { all.push({ a: a, pi: pi }); }); });
    all.sort(function (x, y) { return y.a.length - x.a.length; });
    all.forEach(function (o) {
      var re = new RegExp('(^|[^a-z])(' + o.a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*') + ')[a-z]*', 'g'), m;
      while ((m = re.exec(text))) {
        var start = m.index + m[1].length, end = m.index + m[0].length;
        if (!taken.some(function (t) { return start < t[1] && end > t[0]; })) { taken.push([start, end]); toks.push({ t: 'P', pi: o.pi, pos: start }); }
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    var reN = /(^|[^a-z0-9])(\d{1,3}|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|selusin)(?=$|[^a-z0-9])/g, n;
    while ((n = reN.exec(text))) {
      var pos = n.index + n[1].length;
      if (!taken.some(function (t) { return pos >= t[0] && pos < t[1]; })) toks.push({ t: 'Q', v: NUM_WORDS[n[2]] || parseInt(n[2], 10), pos: pos });
    }
    return toks.sort(function (a, b) { return a.pos - b.pos; });
  }

  function parseOrderText(text, products) {
    var t = text.toLowerCase();
    var info = { items: {}, paid: RE_PAID.test(t), pickup: RE_PICKUP.test(t), address: '', phone: '', mode: 'add' };
    var ph = text.match(RE_PHONE);
    if (ph) { info.phone = ph[0].replace(/[\s-]/g, ''); t = t.replace(ph[0].toLowerCase(), new Array(ph[0].length + 1).join(' ')); }
    var am = t.match(RE_ADDR);
    if (am) {
      info.address = text.substr(am.index + am[0].length - am[5].length, am[5].length)
        .replace(ph ? ph[0] : /$^/, '').replace(/[,\s]*\b(wa|hp|no\.?|telp)\s*:?\s*$/i, '').replace(/[,\s]+$/, '').trim();
      t = t.slice(0, am.index);
    }
    t = t.replace(/(\d+)\s*(x|pcs|pc|bks|box|toples|tpls|tples|porsi|pack|pak|biji|loyang|kotak)\b/g, '$1').replace(/\bx\s*(\d+)/g, '$1');
    if (RE_CANCEL.test(t)) info.mode = 'cancel'; else if (RE_SET.test(t)) info.mode = 'set';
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

  /** @returns {{orders: Array, unclear: Array}} */
  function parse(chat, products, seller) {
    var msgs = splitMessages(chat, seller), buyers = {}, order = [], unclear = [];
    msgs.forEach(function (m) {
      if (m.isSeller) return;
      var info = parseOrderText(m.text, products), key = m.sender.toLowerCase();
      var useful = Object.keys(info.items).length || info.paid || info.address || info.pickup || info.phone;
      if (!useful) { unclear.push({ buyer: m.sender, text: m.text }); return; }
      if (!buyers[key]) { buyers[key] = { buyer: m.sender, items: {}, paid: false, address: '', phone: '', delivery: 'belum' }; order.push(key); }
      var b = buyers[key];
      Object.keys(info.items).forEach(function (pi) {
        var q = info.items[pi], cur = b.items[pi] || 0;
        b.items[pi] = info.mode === 'cancel' ? cur - q : info.mode === 'set' ? q : cur + q;
      });
      if (info.paid) b.paid = true;
      if (info.address) { b.address = info.address; b.delivery = 'kirim'; }
      if (info.pickup) b.delivery = 'ambil';
      if (info.phone) b.phone = info.phone;
    });
    var orders = order.map(function (k) {
      var b = buyers[k];
      return {
        buyer: b.buyer, phone: b.phone, paid: b.paid, delivery: b.delivery, address: b.address, note: '',
        items: Object.keys(b.items).map(function (pi) { return { product: products[pi].name, qty: b.items[pi] }; })
      };
    });
    return { orders: orders, unclear: unclear };
  }

  window.RekapParser = { parse: parse };
})();
