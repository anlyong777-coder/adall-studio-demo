/*!
 * 애드올 스튜디오 ↔ 카페24 쇼핑몰 연결 위젯
 * 카페24 스마트디자인 layout.html 의 body 닫는 태그 바로 위에 이 파일을 불러오는 script 태그를 넣으세요.
 *   (src="https://스튜디오주소/widget.js", defer 속성) → cafe24-skin/README.md 참고
 *
 * 하는 일
 *  1) 상품 상세페이지: [직접 디자인하기] [디자인 샘플 보기] 버튼 추가
 *  2) 편집기에서 돌아오면(?adall_design=코드) 추가입력옵션 칸에 디자인코드를 자동 입력
 *  3) 샘플에서 오면(?adall_sample=번호) 요청사항 칸에 샘플번호 자동 입력
 *  4) <div data-adall="templates|samples|track"> 자리에 템플릿/샘플 목록, 주문조회 폼 표시
 */
(function () {
  if (window.__adallWidget) return; window.__adallWidget = true;
  var script = document.currentScript || [].slice.call(document.scripts).filter(function (s) { return /widget\.js/.test(s.src); }).pop();
  var STUDIO = (script && script.getAttribute('data-studio')) || (script && script.src ? new URL(script.src).origin : '');
  var cfgAttr = function (k, d) { return (script && script.getAttribute('data-' + k)) || d; };
  var BRAND = cfgAttr('color', '#ff5a1f');
  var qp = new URLSearchParams(location.search);

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getJSON(p) { return fetch(STUDIO + p).then(function (r) { return r.json(); }); }
  function css() {
    if (document.getElementById('adall-css')) return;
    var s = el('style', { id: 'adall-css' });
    s.textContent = '.adall-btns{display:flex;gap:8px;margin:12px 0;flex-wrap:wrap}.adall-btn{flex:1;min-width:140px;display:inline-flex;align-items:center;justify-content:center;height:48px;border-radius:8px;font-weight:700;font-size:15px;text-decoration:none!important;border:1px solid ' + BRAND + ';color:' + BRAND + '!important;background:#fff;box-sizing:border-box}.adall-btn.p{background:' + BRAND + ';color:#fff!important}' +
      '.adall-note{margin:10px 0;padding:12px 14px;border-radius:8px;background:#fff4ee;border:1px solid #ffd3c2;font-size:13px;line-height:1.6;color:#333}.adall-note b{color:' + BRAND + '}' +
      '.adall-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}.adall-card{display:block;text-decoration:none!important;color:#222!important;font-size:13px}.adall-card .im{aspect-ratio:4/3;background:#f3f4f6;border-radius:10px;display:flex;align-items:center;justify-content:center;overflow:hidden}.adall-card .im img{max-width:86%;max-height:86%;box-shadow:0 4px 14px rgba(0,0,0,.15)}.adall-card .im.full img{max-width:100%;max-height:100%;box-shadow:none}.adall-card .t{margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.adall-track{display:flex;gap:8px;flex-wrap:wrap}.adall-track input{flex:1;min-width:160px;height:42px;border:1px solid #ccc;border-radius:6px;padding:0 12px}.adall-track button{height:42px;padding:0 18px;border:0;border-radius:6px;background:' + BRAND + ';color:#fff;font-weight:700;cursor:pointer}.adall-tr{display:block;padding:10px 12px;border:1px solid #eee;border-radius:8px;margin-top:8px;text-decoration:none!important;color:#222!important}';
    document.head.appendChild(s);
  }

  // ---------- 상품 상세 ----------
  function productNo() {
    if (window.iProductNo) return String(window.iProductNo);
    if (qp.get('product_no')) return qp.get('product_no');
    var m = /\/product\/[^/]+\/(\d+)(?:\/|$)/.exec(decodeURIComponent(location.pathname));
    return m ? m[1] : '';
  }
  function findAddOption(keys) {
    var inputs = [].slice.call(document.querySelectorAll('input[id^="add_option"],input[name^="add_option"],textarea[id^="add_option"],textarea[name^="add_option"],.input_addoption,input.ProductAddOption'));
    var labelOf = function (i) { var tr = i.closest('tr,li,div'); return tr ? tr.textContent : ''; };
    for (var k = 0; k < keys.length; k++) for (var j = 0; j < inputs.length; j++) if (labelOf(inputs[j]).indexOf(keys[k]) >= 0) return inputs[j];
    return inputs[0] || null;
  }
  function fill(input, value) {
    if (!input) return false;
    var setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set;
    setter.call(input, value);
    ['input', 'keyup', 'change', 'blur'].forEach(function (ev) { input.dispatchEvent(new Event(ev, { bubbles: true })); });
    return true;
  }
  function mountProduct(products) {
    var no = productNo(); if (!no) return;
    var p = products.filter(function (x) { return (x.cafe24_product_no || '').split(',').map(function (s) { return s.trim(); }).indexOf(no) >= 0; })[0];
    if (!p) return;
    css();
    var back = location.href.split('#')[0].replace(/([?&])adall_(design|sample)=[^&]*/g, '$1').replace(/[?&]$/, '');
    var box = document.getElementById('adall-buttons') || el('div');
    box.className = 'adall-btns';
    var html = '';
    if (p.editor_enabled && p.template_count) html += '<a class="adall-btn p" href="' + STUDIO + 'templates.html?product=' + p.code + '&return=' + encodeURIComponent(back) + '">무료 템플릿으로 직접 디자인하기</a>';
    if (p.sample_count) html += '<a class="adall-btn" href="' + STUDIO + 'samples.html?product=' + p.code + '">디자인 샘플 보기 (' + p.sample_count + ')</a>';
    box.innerHTML = html;
    if (!box.parentNode) {
      var anchor = document.querySelector('.xans-product-action, #actionBuy, .action_button, .ec-base-button.gColumn, .btnArea, #totalProducts');
      if (anchor) anchor.parentNode.insertBefore(box, anchor); else return;
    }
    var design = qp.get('adall_design') || sessionGet('adall_design_' + no);
    var sample = qp.get('adall_sample') || sessionGet('adall_sample_' + no);
    if (design) {
      sessionSet('adall_design_' + no, design);
      var okD = fill(findAddOption(['디자인코드', '디자인 코드', '디자인', '요청', '코드']), '디자인코드: ' + design);
      box.insertAdjacentHTML('afterend', '<div class="adall-note">직접 만든 디자인 <b>' + esc(design) + '</b> 이(가) 연결되었습니다. ' + (okD ? '옵션을 고르고 구매하시면 이 디자인 그대로 제작됩니다.' : '<br>※ 주문 요청사항(배송메시지)에 디자인코드 <b>' + esc(design) + '</b> 를 꼭 적어주세요.') + '</div>');
    } else if (sample) {
      sessionSet('adall_sample_' + no, sample);
      var okS = fill(findAddOption(['요청', '샘플', '디자인', '코드']), '샘플번호: ' + sample);
      box.insertAdjacentHTML('afterend', '<div class="adall-note">디자인 샘플 <b>' + esc(sample) + '</b> 스타일로 주문합니다. ' + (okS ? '' : '주문 요청사항에 샘플번호를 꼭 적어주세요. ') + '결제 후 안내 문자의 링크로 상호·문구·로고를 보내주세요.</div>');
    }
  }
  function sessionGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sessionSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } }

  // ---------- 목록 위젯 ----------
  function mountTemplates(box) {
    css();
    var q = new URLSearchParams({ size: box.getAttribute('data-limit') || 8, has_thumb: 1, sort: box.getAttribute('data-sort') || 'popular' });
    if (box.getAttribute('data-product')) q.set('product', box.getAttribute('data-product'));
    if (box.getAttribute('data-industry')) q.set('industry', box.getAttribute('data-industry'));
    getJSON('/api/public/templates?' + q).then(function (r) {
      box.innerHTML = '<div class="adall-grid">' + r.rows.map(function (t) {
        return '<a class="adall-card" href="' + STUDIO + 'editor.html?template=' + t.id + '"><div class="im"><img loading="lazy" src="' + STUDIO + t.thumb + '" alt=""></div><div class="t">' + esc(t.title.replace(/\s*\(.+\)$/, '')) + '</div></a>';
      }).join('') + '</div>';
    });
  }
  function mountSamples(box) {
    css();
    var q = new URLSearchParams({ size: box.getAttribute('data-limit') || 12, sort: box.getAttribute('data-sort') || 'new' });
    if (box.getAttribute('data-product')) q.set('product', box.getAttribute('data-product'));
    if (box.getAttribute('data-q')) q.set('q', box.getAttribute('data-q'));
    getJSON('/api/public/samples?' + q).then(function (r) {
      box.innerHTML = '<div class="adall-grid">' + r.rows.map(function (s) {
        return '<a class="adall-card" href="' + STUDIO + 'sample.html?code=' + encodeURIComponent(s.code) + '"><div class="im full"><img loading="lazy" src="' + STUDIO + (s.thumb || s.image) + '" alt=""></div><div class="t">' + esc(s.code) + ' ' + esc(s.title || '') + '</div></a>';
      }).join('') + '</div>';
    });
  }
  function mountTrack(box) {
    css();
    box.innerHTML = '<form class="adall-track"><input name="phone" placeholder="휴대폰 번호" required><input name="key" placeholder="주문번호 또는 주문자명" required><button>시안확인 · 주문조회</button></form><div class="adall-res"></div>';
    box.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target;
      fetch(STUDIO + '/api/public/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: f.phone.value, key: f.key.value }) })
        .then(function (r) { return r.json(); }).then(function (rows) {
          var res = box.querySelector('.adall-res');
          if (!Array.isArray(rows)) { res.textContent = rows.error || '조회 실패'; return; }
          res.innerHTML = rows.length ? rows.map(function (o) { return '<a class="adall-tr" href="' + STUDIO + 'proof.html?token=' + o.token + '" target="_blank"><b>' + esc(o.status_name) + '</b> · ' + esc(o.product_summary) + ' <span style="color:#999">' + esc(o.order_no) + '</span></a>'; }).join('') : '<p style="color:#999">일치하는 주문이 없어요.</p>';
        });
    };
  }

  function init() {
    getJSON('/api/public/products').then(mountProduct).catch(function () { });
    [].forEach.call(document.querySelectorAll('[data-adall="templates"]'), mountTemplates);
    [].forEach.call(document.querySelectorAll('[data-adall="samples"]'), mountSamples);
    [].forEach.call(document.querySelectorAll('[data-adall="track"]'), mountTrack);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
