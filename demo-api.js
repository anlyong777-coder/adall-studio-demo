// 애드올 스튜디오 정적 체험판(GitHub Pages)용 가짜 서버
// 서버 없이 브라우저 안에서 API 를 흉내 냅니다. 저장되는 디자인·주문은 이 브라우저(localStorage)에만 남습니다.
(function () {
  var realFetch = window.fetch.bind(window);
  var cache = {};
  function data(name) { if (!cache[name]) cache[name] = realFetch('data/' + name).then(function (r) { return r.json(); }); return cache[name]; }
  function store(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function json(body, status) { return new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } }); }
  function err(msg, status) { return json({ error: msg }, status || 400); }
  function rid(n) { var s = ''; var c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for (var i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  function now() { var d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().replace('T', ' ').slice(0, 19); }
  var STATUSES = [['01', '주문요청', '#64748b'], ['02', '견적안내', '#0ea5e9'], ['03', '디자이너매칭', '#6366f1'], ['09', '시안작업중', '#8b5cf6'], ['10', '시안확인요청', '#f59e0b'], ['11', '수정요청', '#ef4444'], ['04', '시안확정', '#10b981'], ['08', '원본업로드', '#14b8a6'], ['05', '제작중', '#2563eb'], ['06', '배송', '#0891b2'], ['07', '배송완료', '#16a34a'], ['98', '보류', '#a16207'], ['99', '취소', '#9ca3af']].map(function (s) { return { code: s[0], name: s[1], color: s[2] }; });
  var SN = {}; STATUSES.forEach(function (s) { SN[s.code] = s.name; });

  function matchWords(t, q, fields) {
    if (!q) return true;
    return String(q).trim().split(/\s+/).every(function (w) { return fields.some(function (f) { return String(t[f] || '').indexOf(w) >= 0; }) || String(t.id || t.code) === w; });
  }
  function page(list, q, defSize) {
    var size = Math.min(Number(q.get('size')) || defSize, 120), p = Math.max(1, Number(q.get('page')) || 1);
    return { total: list.length, page: p, size: size, rows: list.slice((p - 1) * size, p * size) };
  }

  function seedOrders() {
    var o = store('demo_orders', null);
    if (o) return o;
    o = [{
      id: 1, order_no: '20261208-0001', token: 'demo', order_type: 'request', status: '10', company_name: '바삭바삭 치킨 (체험용)', buyer_name: '체험고객', buyer_phone: '010-0000-0000',
      product_summary: '단면종이자석 9x7cm 2,000장', items: [], amount: 39700, pay_method: '무통장입금', pay_status: '입금확인전', receiver_name: '체험고객', address1: '경기도 의정부시', address2: '',
      ship_company: '', tracking_no: '', created_at: now(), designer_name: '김 디자이너', design: null, files: [],
      timeline: [], comments: [{ id: 1, author_type: 'customer', author_name: '체험고객', body: '[디자인 요청사항]\n[상호] 바삭바삭 치킨\n[내용] 전화 031-123-4567 / 후라이드 18,000', files: [], created_at: now() },
        { id: 2, author_type: 'designer', author_name: '디자이너', body: '안녕하세요! 요청하신 내용으로 1차 시안 보내드립니다.', files: [], created_at: now() }],
      proofs: [{ id: 1, version: 1, files: [{ url: 'thumbs/1.jpg', name: '1차 시안' }], note: '빨간색 위주로 배달 전단 느낌을 살렸어요.', decision: 'pending', decision_note: '', created_at: now(), uploader_name: '디자이너' }]
    }];
    save('demo_orders', o); return o;
  }
  function view(o) { var v = JSON.parse(JSON.stringify(o)); v.status_name = SN[o.status]; v.statuses = STATUSES; return v; }

  async function handle(method, path, q, body) {
    var m;
    if (path === 'auth/me') return json({ user: null });
    if (path === 'public/config') { var c = await data('config.json'); return json(c); }
    if (path === 'public/products') return json(await data('products.json'));
    if ((m = /^public\/products\/(.+)$/.exec(path))) { var ps = await data('products.json'); var p = ps.find(function (x) { return x.code === m[1]; }); return p ? json(p) : err('상품 없음', 404); }
    if (path === 'public/industries') return json(await data('industries.json'));
    if (path === 'public/templates') {
      var ts = (await data('templates.json')).filter(function (t) {
        return (!q.get('product') || t.product_code === q.get('product')) && (!q.get('industry') || q.get('industry').split(',').some(function (v) { return t.industry === v || (t.keywords || '').indexOf(v) >= 0; })) &&
          matchWords(t, q.get('q'), ['title', 'keywords', 'industry', 'product_code']) && !q.get('no_thumb');
      });
      var s = q.get('sort');
      ts = ts.slice().sort(function (a, b) { return s === 'new' ? b.id - a.id : (b.featured - a.featured) || (a.id - b.id); });
      return json(page(ts, q, 24));
    }
    if ((m = /^public\/templates\/(\d+)\/thumb$/.exec(path))) return json({ skipped: true });
    if ((m = /^public\/templates\/(\d+)$/.exec(path))) { var tb = await data('tpl-photo.json').catch(function () { return {}; }); if (tb[m[1]]) return json(tb[m[1]]); var r = await realFetch('data/tpl/' + m[1] + '.json'); return r.ok ? json(JSON.parse((await r.text()).replace(/"src":"\/(img|files)\//g, '"src":"$1/'))) : err('템플릿 없음', 404); }
    if (path === 'public/samples') {
      var ss = (await data('samples.json')).filter(function (x) {
        return (!q.get('product') || x.product_code === q.get('product')) && (!q.get('industry') || q.get('industry').split(',').indexOf(x.industry) >= 0) && matchWords(x, q.get('q'), ['title', 'keywords', 'industry', 'product_name', 'code']);
      });
      if (q.get('sort') === 'views') ss = ss.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
      else if (q.get('sort') !== 'popular') ss = ss.slice().sort(function (a, b) { return a.code < b.code ? 1 : -1; });
      return json(page(ss, q, 30));
    }
    if ((m = /^public\/samples\/(.+)$/.exec(path))) {
      var all = await data('samples.json'); var code = decodeURIComponent(m[1]); var x = all.find(function (s) { return s.code === code; });
      if (!x) return err('샘플 없음', 404);
      return json(Object.assign({}, x, { similar: all.filter(function (s) { return s.code !== code && s.industry === x.industry; }).slice(0, 8) }));
    }
    if (path === 'public/upload') return json({ url: body.data, name: body.name, size: Math.round((body.data || '').length * 0.75) });
    if (path === 'public/designs' && method === 'POST') {
      var ds = store('demo_designs', {});
      var dcode = body.code && ds[body.code] ? body.code : 'D' + now().slice(2, 7).replace('-', '') + '-' + rid(5);
      var token = (ds[dcode] && ds[dcode].edit_token) || rid(12);
      var pdfUrl = '';
      if (body.print_pdf) { var bin = atob(body.print_pdf.split(',')[1]); var arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); pdfUrl = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' })); }
      ds[dcode] = { code: dcode, edit_token: token, product_code: body.product_code, size_label: body.size_label, template_id: body.template_id, pages: body.pages, width: body.width, height: body.height, previews: (body.previews || []).slice(0, 2) };
      save('demo_designs', ds);
      if (!localStorage.getItem('demo_designs')) { /* 용량 초과 시 미리보기 없이 저장 */ ds[dcode].previews = []; save('demo_designs', ds); }
      return json({ code: dcode, edit_token: token, previews: body.previews || [], print_file: pdfUrl });
    }
    if ((m = /^public\/designs\/(.+)$/.exec(path))) { var d = store('demo_designs', {})[m[1]]; return d && d.edit_token === q.get('token') ? json(d) : err('디자인을 찾을 수 없습니다.', 404); }
    if (path === 'public/orders' && method === 'POST') {
      if (!body.agree) return err('개인정보 수집·이용에 동의해주세요.');
      var prods = await data('products.json'); var pr = prods.find(function (p) { return p.code === body.product_code; });
      var amount = 0, summary = '';
      if (pr) {
        var vals = Object.keys(body.options || {}).map(function (k) { return body.options[k]; });
        var row = pr.price_table.find(function (t) { return t.size === body.size_label && Number(t.qty) === Number(body.qty) && (!t.v || String(t.v).split('|').every(function (x) { return vals.indexOf(x) >= 0; })); });
        var add = 0; var ot = [];
        pr.options.forEach(function (o) { var ch = o.choices.find(function (c) { return c.label === (body.options || {})[o.name]; }); if (ch) { add += Number(ch.add || 0); ot.push(o.name + ':' + ch.label); } });
        amount = (row ? Number(row.price) : 0) + add;
        summary = (pr.name + ' ' + (body.size_label || '') + ' ' + (body.qty ? Number(body.qty).toLocaleString() + '장' : '') + ' ' + ot.join(' ')).replace(/\s+/g, ' ').trim();
      }
      var os = seedOrders();
      var no = now().slice(0, 10).replace(/-/g, '') + '-' + String(os.length + 1).padStart(4, '0');
      var self = !!body.design_code;
      var dd = self ? store('demo_designs', {})[body.design_code] : null;
      var o = { id: os.length + 1, order_no: no, token: rid(16), order_type: self ? 'self' : (body.sample_code ? 'sample' : 'request'), status: self ? '04' : '03',
        company_name: body.company_name || '', buyer_name: body.buyer_name, buyer_phone: body.buyer_phone, product_summary: summary, items: [], amount: amount,
        pay_method: body.pay_method, pay_status: '입금확인전', receiver_name: body.receiver_name, address1: body.address1, address2: body.address2, ship_company: '', tracking_no: '',
        created_at: now(), designer_name: self ? '' : '체험 디자이너', files: (body.reference_files || []).map(function (f) { return { kind: 'reference', url: f.url, name: f.name }; }),
        design: dd ? { code: dd.code, previews: dd.previews, edit_token: dd.edit_token } : null, timeline: [],
        comments: body.request_text ? [{ id: 1, author_type: 'customer', author_name: body.buyer_name, body: '[디자인 요청사항]\n' + body.request_text, files: [], created_at: now() }] : [], proofs: [] };
      os.push(o); save('demo_orders', os);
      return json({ order_no: no, token: o.token, amount: amount });
    }
    if (path === 'public/track') {
      var digits = String(body.phone || '').replace(/\D/g, '');
      return json(seedOrders().filter(function (o) { return String(o.buyer_phone).replace(/\D/g, '') === digits && [o.order_no, o.buyer_name, o.company_name].indexOf(String(body.key || '').trim()) >= 0; })
        .map(function (o) { return { order_no: o.order_no, product_summary: o.product_summary, status: o.status, status_name: SN[o.status], token: o.token, created_at: o.created_at, company_name: o.company_name }; }));
    }
    if ((m = /^public\/t\/([^/]+)(\/.*)?$/.exec(path))) {
      var orders = seedOrders(); var od = orders.find(function (o) { return o.token === m[1]; });
      if (!od) return err('주문을 찾을 수 없습니다. 링크를 다시 확인해주세요.', 404);
      var rest = m[2] || '';
      var mm;
      if ((mm = /^\/proofs\/(\d+)\/decide$/.exec(rest))) {
        var pf = od.proofs.find(function (p) { return p.id === Number(mm[1]); });
        if (!pf || pf.decision !== 'pending') return err('이미 처리된 시안입니다.');
        if (body.decision === 'revision' && !String(body.note || '').trim()) return err('수정하실 내용을 적어주세요.');
        pf.decision = body.decision; pf.decision_note = body.note || ''; pf.decided_at = now();
        if (body.decision === 'approved') { od.status = '04'; od.comments.push({ id: Date.now(), author_type: 'system', body: pf.version + '차 시안을 승인했습니다.', files: [], created_at: now() }); }
        else { od.status = '11'; od.comments.push({ id: Date.now(), author_type: 'customer', author_name: od.buyer_name, body: '[' + pf.version + '차 시안 수정요청]\n' + body.note, files: [], created_at: now() }); }
      } else if (rest === '/comments') {
        od.comments.push({ id: Date.now(), author_type: 'customer', author_name: od.buyer_name, body: body.body || '', files: body.files || [], created_at: now() });
      }
      save('demo_orders', orders);
      var c2 = await data('config.json');
      return json(Object.assign(view(od), { site: c2.site }));
    }
    return err('체험판에서는 지원하지 않는 기능입니다. (관리자 기능은 GitHub Codespaces 에서 실행해 보세요)', 404);
  }

  window.fetch = function (input, opts) {
    var url = typeof input === 'string' ? input : input.url;
    var mt = /(?:^|\/)api\/(.+)$/.exec(url.replace(location.origin, ''));
    if (!mt || /^https?:\/\//.test(url) && url.indexOf(location.origin) !== 0) return realFetch(input, opts);
    opts = opts || {};
    var full = new URL(mt[1], 'http://x/');
    var body = {};
    try { body = opts.body ? JSON.parse(opts.body) : {}; } catch (e) { }
    return handle((opts.method || 'GET').toUpperCase(), decodeURIComponent(full.pathname.slice(1)), full.searchParams, body).catch(function (e) { return err(String(e.message || e), 500); });
  };

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.style.cssText = 'background:#1f2329;color:#ffd8a8;font-size:13px;text-align:center;padding:7px 10px;font-family:Noto Sans KR,sans-serif';
    b.innerHTML = '🧪 <b>체험용 데모</b> 화면입니다. 디자인 저장·주문은 실제로 접수되지 않고 이 브라우저에만 저장돼요. 시안확인 체험: <a href="proof.html?token=demo" style="color:#fff;text-decoration:underline">체험용 시안 보기</a>';
    if (!/editor\.html/.test(location.pathname)) document.body.prepend(b);
  });
})();
