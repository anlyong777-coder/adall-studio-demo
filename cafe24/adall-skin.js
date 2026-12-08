/*!
 * 애드올 카페24 새 디자인 키트
 * layout.html 의 </body> 바로 위에 넣습니다 (cafe24-skin/README.md 참고).
 *   <link rel="stylesheet" href=".../adall-skin.css">
 *   <script src=".../adall-skin.js" data-all-url="/allproducts.html" defer></script>
 * 하는 일
 *  1) 새 헤더: 로고 · 검색 · 주문조회/장바구니 · [전체 상품] 메가메뉴 · 잘리지 않는 메뉴 줄
 *  2) 오른쪽 퀵메뉴 (카톡상담 · 장바구니 · 주문조회 · 블로그 · 기프트 · 최근본상품 · TOP)
 *  3) <div id="adall-allproducts"></div> 자리에 전체 상품 페이지
 *  4) <div id="adall-main"></div> 자리에 비즈하우스형 메인 섹션
 * 기존 로그인/회원가입/장바구니 링크는 카페24가 만든 것을 그대로 옮겨 써서 로그인 상태가 정확히 유지됩니다.
 */
(function () {
  if (window.__adallSkin) return; window.__adallSkin = true;
  var S = document.currentScript || [].slice.call(document.scripts).filter(function (s) { return /adall-skin\.js/.test(s.src); }).pop();
  var BASE = S && S.src ? S.src.replace(/[^/]*(\?.*)?$/, '') : '';
  var attr = function (k, d) { return (S && S.getAttribute('data-' + k)) || d; };
  var ASSET = attr('assets', BASE + '../');            // 로고·사진 위치 (기본: 체험판 저장소)
  var ALL_URL = attr('all-url', '/allproducts.html');    // 전체 상품 페이지 주소
  var STUDIO = attr('studio', '');                     // 스튜디오 서버 주소 (있으면 템플릿 메뉴 표시)
  var L = {
    kakao: 'http://me2.do/GyI6vtBq', blog: 'https://blog.naver.com/8567533', gift: 'https://adall7.co.kr/',
    designall: 'http://www.design-all.co.kr/', photo: 'http://www.photo-screen.co.kr/index.html',
    order: 'https://adtalk.co.kr/form/order.php', adtalk: 'https://adtalk.co.kr/', samples: '/board/free/list.html?board_no=12',
    pay: '/product/detail.html?product_no=816', payCate: 694, payNo: 816, review: '/board/product/list.html', guide: '/board/free/list.html?board_no=1002',
    myorder: '/myshop/order/list.html', basket: '/order/basket.html', recent: '/product/recent_view_product.html'
  };
  var cate = function (n) { return '/product/list.html?cate_no=' + n; };
  // 결제페이지(분류 694)는 '빠른결제(실시간계좌이체·카드결제·개인결제)' 한 상품만 쓰므로 목록·샘플보기 머리말 없이 그 상품 화면으로 바로 이동
  if (/\/product\/list\.html$/.test(location.pathname) && new RegExp('[?&]cate_no=' + L.payCate + '(&|$)').test(location.search)) {
    location.replace(((/^\/skin-[^/]+/.exec(location.pathname) || [''])[0]) + L.pay);
    return;
  }
  var THUMB = 'https://ad-all.co.kr/web/product/medium/';
  // [이름, 카페24 분류번호, 대표사진, (외부링크)]
  var MENU = [
    { g: '종이자석전단지', items: [['단면종이자석전단지', 30, 'ai:p-magnet1'], ['양면종이자석전단지', 316, 'ai:p-magnet2'], ['부동산종이자석', 2846, 'ai:p-magnet-realty'], ['중국집메뉴판', 117, 'ai:p-menu-china']] },
    { g: '자석스티커', items: [['통자석스티커', 31, 'ai:p-magnet-sticker'], ['차량용자석', 35, 'ai:p-car-magnet'], ['자석간판/현관문스티커', 2847, '202410/b2185287e7293787fc44c8e2dbfaaae5.jpg']] },
    { g: '스티커', items: [['일반스티커', 70, 'ai:p-sticker'], ['도무송스티커', 71, '202301/08e45317d73be2920521ac60797079a6.jpg'], ['신매직스티커', 270, '202105/271592105f2ba6a61820233391889860.jpg'], ['배달리뷰스티커', 2841, 'ai:p-review-sticker'], ['손글씨포스트잇', 2839, 'ai:p-postit'], ['손글씨스티커', 2836, '202410/8cd2d9b34e715895c10b9136210e7b2c.jpg']] },
    { g: '전단지', items: [['단면전단지', 36, 'ai:p-flyer'], ['양면전단지', 36, '202107/8aacb1b5bad7d9a25ba0b65564860ca0.jpg']] },
    { g: '봉투', items: [['컬러소봉투', 286, 'ai:p-envelope'], ['컬러대봉투', 285, '202107/2f5b0692de0601f78e5ad2026feee0ff.jpg'], ['흑백소봉투', 289, '202105/ce77c6649d2e8086744d7a27b5f2f8f4.jpg'], ['흑백대봉투', 287, '202105/cb5b56a8f3b1689aeeff307825e1c805.jpg']] },
    { g: '서식지', items: [['빌지', 112, 'ai:p-billji'], ['NCR지', 113, '202108/4718ac13c85e95675fe1f9d37121e2e2.jpg']] },
    { g: '기프트·판촉', ext: L.gift, items: [
      ['오프너', 34, '202508/4b8ea4c573f388935b1074170f89211b.jpg'], ['부채', 272, '202107/7e29d27aa2f303edd6962cee8133f679.jpg'], ['이쑤시개', 271, '202105/8191b5ce803186fc2c98c0ae15653145.jpg'],
      ['휴대폰용품', 0, 'https://adall7.co.kr/data/goods/754551/thumb-7s5wvndL69ChjGej6lfSxZdesPaS4L_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=012'],
      ['USB/전자기기', 0, 'https://adall7.co.kr/data/goods/654781/thumb-yr5R1bgFkk5mZlPlrjrgFDfTtd8CV1_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=003'],
      ['가정/생활', 0, 'https://adall7.co.kr/data/goods/454787/thumb-aeubSbFK2Ly11v4QTYkCDK3dD5s1z6_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=005'],
      ['수건/타올', 0, 'https://adall7.co.kr/data/goods/593491/thumb-L82UBUwTSjqlJNfULSSljpP44hEpjk_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=011'],
      ['주방용품·텀블러', 0, 'https://adall7.co.kr/data/goods/621709/thumb-4QmxZX2qh7PWJWFEKXScMXcwfHKpCR_202x202.png', 'https://adall7.co.kr/shop/list.php?ca_id=009'],
      ['가방/지갑/모자', 0, 'https://adall7.co.kr/data/goods/517111/thumb-ZqeNyJLcQHvLblteP3U7Reh5YbfyDn_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=002'],
      ['사무/문구/완구', 0, 'https://adall7.co.kr/data/goods/168372/thumb-SsMC8VFHJZGjdJeutwACrk3ekWF9me_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=001'],
      ['건강/여행/레저', 0, 'https://adall7.co.kr/data/goods/732992/thumb-vBB97wgnZVQkZ4umcyKAc8jWufzsQK_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=004'],
      ['우산', 0, 'https://adall7.co.kr/data/goods/765876/thumb-c75PLjBzTDgGbPJH1XhvAMz3adWv79_202x202.png', 'https://adall7.co.kr/shop/list.php?ca_id=010'],
      ['상패/트로피', 0, 'https://adall7.co.kr/data/goods/942149/thumb-gy3hs13nX7spmACD3rVDZ79X3YB3Rj_202x202.jpg', 'https://adall7.co.kr/shop/list.php?ca_id=006']] },
    { g: '명함/쿠폰', items: [['명함', 33, 'ai:p-card'], ['쿠폰', 273, 'ai:p-coupon'], ['스크래치복권', 116, '202110/b95d19d78382861c255a4fa428d71ca1.jpg']] },
    { g: '상업인쇄물', items: [['카달로그/브로셔', 275, '202105/810613a9cfba471a7a3755f8559ce0e6.jpg'], ['리플렛/팜플렛', 274, '202105/f7fa87546b2ef35a67b09e6399a27c3a.jpg'], ['포스터', 276, 'ai:p-poster']] },
    { g: '실사출력', items: [['A형철재입간판', 537, '202105/e0087f3b539abfe6ce69db87afc6b06f.jpg'], ['유포지/켈지', 277, '202105/8c0a3bc961ddbcd714481f76c8cc41d7.jpg'], ['배너', 115, 'ai:p-banner'], ['현수막', 38, 'ai:p-placard'], ['에어간판', 2870, '202403/c972b6f8227ea37556eef9b807c34c5c.jpg']] },
    { g: '기타인쇄물', items: [['상품권', 118, '202105/a87ab0af1c6888115b65b868f99349d6.jpg'], ['테이블 세팅지', 114, 'ai:p-table-setting']] },
    { g: '디자인서비스', items: [['로고디자인', 2849, 'ai:p-logo'], ['홈페이지형블로그', 2850, '202501/33c89b50fef5b5c7e0ccb171ff969d22.jpg'], ['상세페이지디자인', 2856, '202306/075ab5eeb9e92c49f24635f4229b2f86.jpg'], ['배너디자인', 2857, '202501/aa088ed37859d85910356774d171d311.jpg']] },
    { g: '마케팅서비스', items: [['아일육 마케팅 교육', 2884, '202505/f0d9008e23eed83e047dc1cad1a9d580.jpg'], ['애드올X장사닥터', 2854, '202509/4a6f343bc9bc66488e4e04f39f2977e5.jpg'], ['마케팅', 2890, '202501/4bf36f1619d58fe664c601ec978b4110.jpg']] },
    { g: '정책자금 컨설팅', items: [['정책·보조자금 컨설팅', 2858, '202610/988d06524e0c97f37cc6d43a21a34944.png']] },
    { g: '업종전문상품', items: [['통신사/대리점 전용상품', 2848, '202206/17ac52f890037787dc4f9a6ae69fff7a.jpg'], ['선거홍보물', 2871, '202403/1ca879b93cf2a80b846243f727aa34e2.jpg']] }
  ];
  var itemUrl = function (i) { return i[3] || cate(i[1]); };
  var itemAttr = function (i) { return i[3] ? ' target="_blank" rel="noopener"' : ''; };
  var itemImg = function (i) { var s = i[2] || ''; return s.indexOf('ai:') === 0 ? ASSET + 'img/ai/' + s.slice(3) + '.jpg' : /^https?:/.test(s) ? s : s ? THUMB + s : ''; };
  var groupUrl = function (m, k) { return m.ext ? ALL_URL + '#g' + k : cate(m.items[0][1]); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }
  function curCate() { var m = /[?&]cate_no=(\d+)/.exec(location.search); return m ? Number(m[1]) : 0; }
  var IC = {
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    truck: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h13v10H3zM16 10h3l2 3v4h-5"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg>',
    doc: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    cart: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 4h2l2.4 11h11L21 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>',
    gift: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/></svg>',
    eye: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    user: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
    talk: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 6l-1 3.6 4.1-2.7c.6.1 1.1.1 1.7.1 5 0 9-3.1 9-7s-4-7-9-7z"/></svg>'
  };

  function css() {
    if ($('#adall-skin-css') || $('link[href*="adall-skin.css"]')) return;
    var l = document.createElement('link'); l.id = 'adall-skin-css'; l.rel = 'stylesheet'; l.href = BASE + 'adall-skin.css'; document.head.appendChild(l);
  }

  // ---------- 헤더 ----------
  function header() {
    var cur = curCate();
    var root = document.createElement('div');
    root.className = 'aw-root';
    var basketCnt = (/(?:^|;\s*)basketcount_\d+=(\d+)/.exec(document.cookie) || [])[1] || '';
    root.innerHTML =
      '<div class="aw-top"><div class="aw-wrap"><div class="aw-family"><span>인쇄광고의 모든 것 · 고객센터 1566-7379</span>' +
      '<a href="/" class="on">애드올</a><a href="' + L.gift + '" target="_blank">애드올기프트</a><a href="' + L.photo + '" target="_blank">포토스크린</a><a href="' + L.designall + '" target="_blank">디자인올</a></div>' +
      '<div class="aw-member" id="adMember"></div></div></div>' +
      '<header class="aw-hd" id="adHd"><div class="aw-wrap aw-main">' +
      '<a class="aw-logo" href="/" aria-label="애드올 홈"><img class="m" src="' + ASSET + 'img/brand/logo-mark.png" alt=""><img class="w" src="' + ASSET + 'img/brand/logo-word.png" alt="ADALL 애드올"></a>' +
      '<div class="aw-sbox"><form class="aw-search" action="/product/search.html" method="get"><input name="keyword" placeholder="제품명이나 샘플번호로 검색 (예: 종이자석)" value="' + esc((/[?&]keyword=([^&]*)/.exec(location.search) || [])[1] ? decodeURIComponent((/[?&]keyword=([^&]*)/.exec(location.search))[1].replace(/\+/g, ' ')) : '') + '"><button aria-label="검색">' + IC.search + '</button></form>' +
      '<div class="aw-hot"><b>인기</b>' + ['종이자석', '전단지', '명함', '현수막', '차량용자석', '배달리뷰스티커'].map(function (k) { return '<a href="/product/search.html?keyword=' + encodeURIComponent(k) + '">' + k + '</a>'; }).join('') + '</div></div>' +
      '<div class="aw-acts"><a href="/myshop/index.html">' + IC.user + '마이쇼핑</a><a href="' + L.myorder + '">' + IC.truck + '주문조회</a><a href="' + L.adtalk + '" target="_blank">' + IC.doc + '시안확인</a><a href="' + L.basket + '">' + IC.cart + '<span class="cnt">' + esc(basketCnt === '0' ? '' : basketCnt) + '</span>장바구니</a></div>' +
      '<div class="aw-tel"><small>고객센터 평일 09:30~17:30</small><b>1566-7379</b></div>' +
      '</div>' +
      '<nav class="aw-gnb" id="adGnb"><div class="aw-wrap">' +
      '<button type="button" class="aw-allbtn" id="adAllBtn" aria-expanded="false"><span class="hb"><i></i><i></i><i></i></span>전체 상품</button>' +
      '<div class="aw-links" id="adLinks">' +
      (STUDIO ? '<a href="' + STUDIO + '/templates" class="strong">템플릿으로 직접 만들기</a>' : '') +
      '<a href="' + L.samples + '">샘플모아보기</a><a href="' + L.order + '" class="strong" target="_blank">주문서작성</a><a href="' + L.pay + '">결제바로하기</a><a href="' + L.review + '">제품후기</a>' +
      '<span class="sep"></span>' +
      MENU.map(function (m, k) { var on = m.items.some(function (i) { return i[1] && i[1] === cur; }); return '<a class="gcat' + (on ? ' on' : '') + '" data-g="' + k + '" href="' + groupUrl(m, k) + '"' + (m.ext ? '' : '') + '>' + esc(m.g) + '</a>'; }).join('') +
      '</div></div>' +
      '<div class="aw-mega" id="adMega" hidden><div class="aw-wrap"><div class="aw-mega-grid">' +
      MENU.map(function (m, k) { return '<div class="aw-mg"><a class="mh" href="' + groupUrl(m, k) + '">' + esc(m.g) + '</a>' + m.items.map(function (i) { return '<a href="' + itemUrl(i) + '"' + itemAttr(i) + '>' + esc(i[0]) + (i[3] ? '<span class="aw-ext">↗</span>' : '') + '</a>'; }).join('') + '</div>'; }).join('') +
      '</div><div class="aw-mega-foot"><span>↗ 표시는 애드올기프트(판촉물 전문몰)로 이동해요. 찾는 상품이 없으면 고객센터 1566-7379로 문의하세요.</span><a class="aw-btn p" href="' + ALL_URL + '">전체 상품 한눈에 보기 →</a></div></div></div>' +
      '<div class="aw-gdrop" id="adDrop" hidden></div>' +
      '</nav></header>';
    var old = $('#header');
    if (old && old.parentNode) old.parentNode.insertBefore(root, old);
    else document.body.insertBefore(root, document.body.firstChild);
    // 카페24 로그인 상태 링크를 그대로 옮겨옴 (로그인/로그아웃/마이쇼핑 등)
    var mem = $('#adMember');
    var states = $$('#header ul[class*="xans-layout-state"]');
    if (states.length) states.forEach(function (u) { mem.appendChild(u); });
    else mem.innerHTML = '<a href="/member/login.html">로그인</a><a href="/member/join.html">회원가입</a><a href="' + L.basket + '">장바구니</a>';
    if (!$('a[href*="board_no=1002"]', mem)) mem.insertAdjacentHTML('beforeend', '<a href="' + L.guide + '">작업가이드</a>');
    document.documentElement.classList.add('aw-on');
    // 헤더 높이를 CSS 변수로 (전체 상품 페이지 탭 고정용)
    var setH = function () { var h = $('#adHd'); if (h) document.documentElement.style.setProperty('--aw-hdr-h', h.offsetHeight + 'px'); };
    setH(); window.addEventListener('resize', setH);
    gnb();
  }

  function gnb() {
    var nav = $('#adGnb'), btn = $('#adAllBtn'), mega = $('#adMega'), links = $('#adLinks'), drop = $('#adDrop');
    var desktop = function () { return window.innerWidth > 760 && window.matchMedia('(hover: hover)').matches; };
    var pinned = false, tM = 0, tD = 0;
    function openMega() { clearTimeout(tM); hideDrop(); mega.hidden = false; btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
    function closeMega() { mega.hidden = true; pinned = false; btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    function hideDrop() { clearTimeout(tD); drop.hidden = true; }
    btn.addEventListener('click', function () { if (!mega.hidden && pinned) closeMega(); else { openMega(); pinned = true; } });
    btn.addEventListener('mouseenter', function () { if (desktop()) openMega(); });
    btn.addEventListener('mouseleave', function () { if (!pinned) tM = setTimeout(closeMega, 220); });
    mega.addEventListener('mouseenter', function () { clearTimeout(tM); });
    mega.addEventListener('mouseleave', function () { if (!pinned) tM = setTimeout(closeMega, 220); });
    document.addEventListener('click', function (e) { if (!mega.hidden && !nav.contains(e.target)) closeMega(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMega(); hideDrop(); } });
    $$('.gcat', links).forEach(function (a) {
      a.addEventListener('mouseenter', function () {
        if (!desktop() || !mega.hidden) return;
        clearTimeout(tD);
        var m = MENU[a.getAttribute('data-g')];
        drop.innerHTML = m.items.map(function (i) { return '<a href="' + itemUrl(i) + '"' + itemAttr(i) + '>' + esc(i[0]) + (i[3] ? '<span class="aw-ext">↗</span>' : '') + '</a>'; }).join('');
        var nr = nav.getBoundingClientRect(), ar = a.getBoundingClientRect();
        drop.hidden = false;
        drop.style.left = Math.max(0, Math.min(ar.left - nr.left, nr.width - drop.offsetWidth - 8)) + 'px';
      });
      a.addEventListener('mouseleave', function () { tD = setTimeout(hideDrop, 180); });
    });
    drop.addEventListener('mouseenter', function () { clearTimeout(tD); });
    drop.addEventListener('mouseleave', function () { tD = setTimeout(hideDrop, 180); });
    // 한 줄에 다 안 들어가는 분류는 반쯤 잘려 보이지 않게 통째로 숨김 (전체 상품 메뉴에는 모두 있음)
    function fit() {
      var cats = $$('.gcat', links);
      cats.forEach(function (a) { a.style.display = ''; });
      if (window.innerWidth <= 760) return;
      var right = links.getBoundingClientRect().right, cut = false;
      cats.forEach(function (a) { if (cut || a.getBoundingClientRect().right > right + 0.5) { a.style.display = 'none'; cut = true; } });
    }
    fit(); window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    setTimeout(fit, 800);
    if (location.hash === '#adall-all') openMega();
  }

  // ---------- 퀵메뉴 ----------
  function quick() {
    var q = document.createElement('aside');
    q.className = 'aw-quick';
    q.innerHTML =
      '<a class="q c0" href="' + L.kakao + '" target="_blank" rel="noopener">' + IC.talk + '카톡상담</a>' +
      '<a class="q c1" href="' + L.basket + '">' + IC.cart.replace('width="24" height="24"', 'width="22" height="22"') + '장바구니</a>' +
      '<a class="q c2" href="' + L.myorder + '">' + IC.truck.replace('width="24" height="24"', 'width="22" height="22"') + '주문조회</a>' +
      '<a class="q c4" href="' + L.blog + '" target="_blank" rel="noopener"><b>blog</b>블로그</a>' +
      '<a class="q c5" href="' + L.gift + '" target="_blank" rel="noopener">' + IC.gift + '기프트</a>' +
      '<a class="q c3" href="' + L.recent + '">' + IC.eye + '최근본상품</a>' +
      '<button type="button" class="q top" aria-label="맨 위로">▲<br>TOP</button>';
    document.body.appendChild(q);
    q.querySelector('.top').onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
  }

  // ---------- 전체 상품 페이지 ----------
  function allProducts(box) {
    var total = MENU.reduce(function (s, m) { return s + m.items.length; }, 0);
    box.className = 'aw-page';
    box.innerHTML = '<div class="aw-wrap">' +
      '<div class="aw-allp-head"><div><h1>전체 상품</h1><p>애드올의 모든 인쇄·디자인·마케팅 상품과 애드올기프트 판촉물을 한눈에 보세요.</p></div>' +
      '<div class="aw-allp-stat"><b>' + MENU.length + '</b>개 분류 · <b>' + total + '</b>개 상품</div></div>' +
      '<nav class="aw-allp-tabs" id="adTabs">' + MENU.map(function (m, k) { return '<a class="aw-chip" href="#g' + k + '">' + esc(m.g) + '<small>' + m.items.length + '</small></a>'; }).join('') + '</nav>' +
      MENU.map(function (m, k) {
        return '<section class="aw-allp-g" id="g' + k + '"><div class="aw-allp-gh"><h2>' + esc(m.g) + '</h2><span>' + m.items.length + '개 상품</span>' +
          (m.ext ? '<a href="' + m.ext + '" target="_blank" rel="noopener">애드올기프트 바로가기 ↗</a>' : '<a href="' + cate(m.items[0][1]) + '">' + esc(m.items[0][0]) + ' 보러가기 →</a>') + '</div>' +
          '<div class="aw-grid">' + m.items.map(function (i) {
            var img = itemImg(i);
            return '<a class="aw-card" href="' + itemUrl(i) + '"' + itemAttr(i) + '><div class="ph">' + (img ? '<img src="' + img + '" alt="' + esc(i[0]) + '" loading="lazy">' : '') + (i[3] ? '<span class="tag g">기프트</span>' : '') + '</div>' +
              '<div class="nm">' + esc(i[0]) + '</div><div class="mt">' + (i[3] ? '애드올기프트에서 보기 ↗' : '상품 보러가기 →') + '</div></a>';
          }).join('') + '</div></section>';
      }).join('') + '</div>';
    var tabs = $$('#adTabs .aw-chip'), secs = $$('.aw-allp-g', box);
    function spy() {
      var hd = $('#adHd'), y = (hd ? hd.offsetHeight : 0) + 90, cur = 0;
      secs.forEach(function (s, k) { if (s.getBoundingClientRect().top <= y) cur = k; });
      tabs.forEach(function (t, k) { t.classList.toggle('on', k === cur); });
    }
    window.addEventListener('scroll', spy, { passive: true }); spy();
    if (location.hash && /^#g\d+$/.test(location.hash)) setTimeout(function () { var t = $(location.hash); if (t) t.scrollIntoView(); }, 80);
  }

  // ---------- 메인 섹션 ----------
  function mainSections(box) {
    var img = function (n) { return ASSET + 'img/ai/' + n + '.jpg'; };
    var icons = [['단면종이자석', 30, 'p-magnet1'], ['명함', 33, 'p-card'], ['일반스티커', 70, 'p-sticker'], ['단면전단지', 36, 'p-flyer'], ['배너', 115, 'p-banner'], ['현수막', 38, 'p-placard'],
      ['차량용자석', 35, 'p-car-magnet'], ['쿠폰', 273, 'p-coupon'], ['통자석스티커', 31, 'p-magnet-sticker'], ['배달리뷰스티커', 2841, 'p-review-sticker'], ['포스터', 276, 'p-poster'], ['중국집메뉴판', 117, 'p-menu-china'],
      ['테이블 세팅지', 114, 'p-table-setting'], ['손글씨포스트잇', 2839, 'p-postit'], ['컬러소봉투', 286, 'p-envelope'], ['부동산종이자석', 2846, 'p-magnet-realty'], ['로고디자인', 2849, 'p-logo'], ['빌지', 112, 'p-billji']];
    box.className = 'aw-page';
    box.innerHTML = '<div class="aw-wrap">' +
      '<section class="aw-hero" id="adHero">' +
      '<div class="sl on" style="background-image:url(\'' + img('hero-1') + '\')"><div class="cp"><span class="k">배달 · 매장 사장님 필수템</span><h2>배달 주문을 부르는<br><em>종이자석 · 스티커 · 쿠폰</em></h2><p>디자인비 무료, 무제한 수정.<br>시안은 카톡으로 확인하고 승인하면 바로 제작해요.</p><a class="aw-btn p lg" href="' + cate(30) + '">종이자석 보러가기</a></div></div>' +
      '<div class="sl" style="background-image:url(\'' + img('hero-2') + '\')"><div class="cp"><span class="k" style="color:#1d3557">신학기 원생 모집 시즌</span><h2>학원 홍보물,<br><em style="color:#1d3557">전단 · 배너 · 포스터</em> 한 번에</h2><p>영어 · 수학 · 태권도 · 미술 · 음악 학원<br>실제 제작 샘플을 골라 주문하세요.</p><a class="aw-btn d lg" href="' + L.samples + '">샘플 모아보기</a></div></div>' +
      '<div class="sl" style="background-image:url(\'' + img('hero-3') + '\')"><div class="cp"><span class="k">전문 디자이너 1:1 매칭</span><h2>디자인은 맡기고<br><em>시안은 카톡으로</em> 확인하세요</h2><p>주문서만 남기면 디자이너가 배정되고,<br>버튼 하나로 승인하면 바로 인쇄에 들어가요.</p><a class="aw-btn p lg" href="' + L.order + '" target="_blank">주문서 작성하기</a></div></div>' +
      '<div class="ctl"><button type="button" data-d="-1" aria-label="이전">‹</button><span id="adHn">1 / 3</span><button type="button" data-d="1" aria-label="다음">›</button></div></section>' +
      '<section class="aw-trust"><div><i>📦</i><span><b>69,000+</b>누적 주문</span></div><div><i>🎨</i><span><b>45,000+</b>실제 제작 디자인</span></div><div><i>✏️</i><span><b>디자인비 무료</b>무제한 수정</span></div><div><i>💬</i><span><b>카톡 시안확인</b>승인 즉시 제작</span></div></section>' +
      '<div class="aw-sec"><h2>상품 둘러보기</h2><a href="' + ALL_URL + '">전체 상품 보기 →</a></div>' +
      '<section class="aw-icons">' + icons.map(function (p) { return '<a href="' + cate(p[1]) + '"><img src="' + img(p[2]) + '" alt="" loading="lazy">' + esc(p[0]) + '</a>'; }).join('') + '</section>' +
      '<div class="aw-sec"><h2>원하는 방법으로 주문하세요</h2></div>' +
      '<section class="aw-paths">' +
      '<a class="aw-path" href="' + L.samples + '"><b>방법 1</b><h3>샘플 골라서 주문</h3><p>4만 5천 개가 넘는 실제 제작 디자인 중 마음에 드는 걸 고르면 우리 가게 정보로 바꿔 드려요.</p><span class="go">샘플 모아보기 →</span></a>' +
      '<a class="aw-path" href="' + L.order + '" target="_blank"><b>방법 2</b><h3>디자이너에게 맡기기</h3><p>주문서에 원하는 내용만 적어주세요. 전문 디자이너가 시안을 만들어 카톡으로 보내드려요.</p><span class="go">주문서 작성하기 →</span></a>' +
      '<a class="aw-path" href="' + L.pay + '"><b>방법 3</b><h3>상담 후 바로 결제</h3><p>전화·카톡으로 상담받은 주문은 결제바로하기에서 금액만 선택해서 결제하세요.</p><span class="go">결제바로하기 →</span></a>' +
      '</section>' +
      '<section class="aw-cta"><div class="tx"><span class="badge">판촉물이 필요하세요?</span><h3>볼펜 · 텀블러 · 우산 · 물티슈까지<br>애드올기프트에서 한 번에</h3><p>로고 인쇄 판촉물 수천 가지. 행사·업종·가격대별로 골라보세요.</p><a class="aw-btn p" href="' + L.gift + '" target="_blank">애드올기프트 바로가기 ↗</a></div><div class="im g4">' + [0, 4, 8, 5].map(function (k) { var i = MENU[6].items[k]; return '<img src="' + i[2] + '" alt="' + esc(i[0]) + '" loading="lazy">'; }).join('') + '</div></section>' +
      '<div class="aw-sec"><h2>홍보물, 이렇게 완성돼요</h2></div>' +
      '<section class="aw-steps"><div><b>STEP 1</b><h4>주문 · 샘플 선택</h4><p>샘플을 고르거나 주문서를 작성하세요.</p></div><div><b>STEP 2</b><h4>디자이너 매칭</h4><p>상품 전문 디자이너가 배정돼요.</p></div><div><b>STEP 3</b><h4>카톡으로 시안 확인</h4><p>시안을 보고 승인 또는 수정요청.</p></div><div><b>STEP 4</b><h4>인쇄 · 제작</h4><p>승인 즉시 인쇄에 들어가요.</p></div><div><b>STEP 5</b><h4>배송 · 송장 안내</h4><p>발송되면 송장번호를 알려드려요.</p></div></section>' +
      '</div>';
    var slides = $$('#adHero .sl'), hi = 0, timer;
    function show(i) { hi = (i + slides.length) % slides.length; slides.forEach(function (s, k) { s.classList.toggle('on', k === hi); }); $('#adHn').textContent = (hi + 1) + ' / ' + slides.length; }
    function restart() { clearInterval(timer); timer = setInterval(function () { show(hi + 1); }, 5500); }
    $$('#adHero .ctl button').forEach(function (b) { b.onclick = function () { show(hi + Number(b.getAttribute('data-d'))); restart(); }; });
    restart();
  }


  // ===== 업종 묶음 (비즈하우스형): 59개 업종을 8묶음 36개로 합쳐서 짧게 =====
  // [묶음, [[칩 이름, [포함 키워드...]], ...]] — 위에서부터 먼저 맞는 칩에 들어감 (애견이 병원보다 먼저)
  var IND = [
    ['한식·고기', [['한식·백반', ['한식', '백반', '찌개']], ['고기·곱창', ['고기', '곱창']], ['족발·닭발', ['족발', '닭발']], ['탕·찜요리', ['탕요리', '찜요리']], ['도시락·죽', ['도시락', '죽전문']]]],
    ['배달·분식', [['치킨', ['치킨']], ['피자·햄버거', ['피자', '햄버거']], ['중식·탕수육', ['중식', '탕수육']], ['분식·돈까스', ['분식', '돈까스']], ['국수·냉면', ['국수', '냉면']]]],
    ['카페·주점·외식', [['카페·디저트', ['커피', '카페', '디저트', '베이커리']], ['회·초밥', ['회전문', '초밥']], ['호프·주점', ['맥주', '호프', '주점']], ['기타 음식점', ['음식점기타', '기타요리']]]],
    ['학원·교육', [['입시·보습', ['수학', '영어', '단과', '입시']], ['공부방·과외', ['과외', '공부방', '독서', '논술']], ['유아·어린이', ['유아', '어린이']], ['예체능·스포츠', ['음악', '예능', '태권도', '스포츠', '미술', '체육']], ['기타 학원', ['학원기타']]]],
    ['뷰티·건강·병원', [['헤어·네일·피부', ['헤어', '네일', '피부', '미용']], ['헬스·요가', ['헬스', '요가', '필라테스']], ['애견·동물병원', ['애견', '동물', '애완']], ['병원·의료', ['의료', '병원', '한의원', '복지']]]],
    ['부동산·생활', [['부동산·분양', ['부동산', '분양']], ['인테리어·설비', ['인테리어', '누수', '설비', '수리', '청소', '시공']], ['이사·렌탈·배달', ['렌탈', '이사', '배달', '심부름', '운송']], ['세탁소', ['세탁']], ['자동차', ['자동차']]]],
    ['쇼핑·IT·금융', [['휴대폰·인터넷', ['핸드폰', '휴대폰', '인터넷', '통신']], ['컴퓨터·PC방', ['컴퓨터', 'pc방', '게임']], ['마트·식품', ['마트', '반찬', '식품', '유통']], ['의류·꽃집', ['의류', '패션', '꽃집']], ['매입·대출', ['거래', '매입', '판매', '대출', '파산']]]],
    ['종교·광고·기타', [['종교', ['종교']], ['안내·제품광고', ['안내광고', '제품광고', '광고']], ['기타 업종', ['회사', '문화', '기타']]]]
  ];
  function indKey(s) { return String(s).toLowerCase().replace(/\(\s*[\d,]+\s*\)|[\s&\/·,.()]/g, ''); }
  function indChip(name) {
    var k = indKey(name);
    for (var g = 0; g < IND.length; g++) for (var c = 0; c < IND[g][1].length; c++) if (IND[g][1][c][1].some(function (w) { return k.indexOf(w) >= 0; })) return [g, c];
    return null;
  }
  function industries() {
    var box = $('.xans-product-menupackage'); if (!box || $('.aw-ind')) return;
    var seen = {}, items = [], parents = [];
    $$('ul.menuCategory a, .menuCategory a', box).forEach(function (a) {
      var t = a.textContent.replace(/\s+/g, ' ').trim(), m = /^(.*?)\s*\(\s*([\d,]+)\s*\)$/.exec(t), h = a.getAttribute('href') || '';
      if (!m || !/cate_no=\d+/.test(h) || seen[h]) return; seen[h] = 1;
      var it = { n: m[1].trim(), c: Number(m[2].replace(/,/g, '')), h: h };
      (/샘플$/.test(it.n) ? parents : items).push(it);
    });
    // PC는 그룹 제목에 개수가 없음 → 제목 링크도 수집
    $$('.xans-product-menucategory > strong a', box).forEach(function (a) { var h = a.getAttribute('href'); if (h && !seen[h]) { seen[h] = 1; parents.push({ n: a.textContent.trim(), c: 0, h: h }); } });
    if (items.length < 12) return;
    var chips = IND.map(function (g) { return g[1].map(function (c) { return { n: c[0], m: [] }; }); }), etc = [];
    items.forEach(function (it) { var p = indChip(it.n); if (p) chips[p[0]][p[1]].m.push(it); else etc.push(it); });
    etc.forEach(function (it) { chips[IND.length - 1].push({ n: it.n, m: [it] }); });
    var all = [];
    chips.forEach(function (gc) { gc.forEach(function (c) { c.m.sort(function (a, b) { return b.c - a.c; }); c.c = c.m.reduce(function (s, x) { return s + x.c; }, 0); if (c.m.length) all.push(c); }); });
    var top = all.filter(function (c) { return !/기타/.test(c.n); }).sort(function (a, b) { return b.c - a.c; }).slice(0, 8);
    var cur = curCate();
    var chipHtml = function (c, nc) {
      var on = c.m.some(function (x) { return /cate_no=(\d+)/.exec(x.h)[1] == cur; });
      return '<a class="aw-ichip' + (on ? ' on' : '') + '" href="' + esc(c.m[0].h) + '" data-ind="' + esc(JSON.stringify({ n: c.n, m: c.m })) + '" data-k="' + esc(indKey(c.n + c.m.map(function (x) { return x.n; }).join(''))) + '" title="' + esc(c.m.map(function (x) { return x.n + ' ' + x.c; }).join(' · ')) + '">' + esc(c.n) + (nc ? '' : '<i>' + c.c + '</i>') + '</a>';
    };
    var el = document.createElement('div'); el.className = 'aw-ind aw-page';
    el.innerHTML = '<div class="aw-ind-hd"><b>업종별 샘플</b><span>' + items.length + '개 업종을 ' + all.length + '개로 묶었어요</span>' +
      '<label class="aw-ind-q"><input type="search" placeholder="업종 찾기 (예: 냉면, 네일)"></label></div>' +
      '<div class="aw-ind-top"><em>인기</em>' + top.map(function (c) { return chipHtml(c); }).join('') + (parents.length ? '<span class="aw-ind-all">' + parents.map(function (p) { return '<a href="' + esc(p.h) + '">' + esc(p.n.replace(/샘플$/, '')) + ' 전체' + (p.c ? ' ' + p.c : '') + '</a>'; }).join('') + '</span>' : '') + '</div>' +
      '<div class="aw-ind-tabs">' + IND.map(function (g, i) { return chips[i].some(function (c) { return c.m.length; }) ? '<button type="button" data-g="' + i + '">' + esc(g[0]) + '</button>' : ''; }).join('') + '</div>' +
      '<div class="aw-ind-grid">' + IND.map(function (g, i) { var cs = chips[i].filter(function (c) { return c.m.length; }); return cs.length ? '<section data-g="' + i + '"><h4>' + esc(g[0]) + '</h4><div>' + cs.map(function (c) { return chipHtml(c, 1); }).join('') + '</div></section>' : ''; }).join('') + '</div>' +
      '<p class="aw-ind-none" hidden>찾는 업종이 없어요. <a href="' + esc(L.kakao) + '" target="_blank">카톡으로 문의</a>하시면 맞춤 시안을 만들어 드려요.</p>';
    // 업종 페이지 안: 패널은 접고, 같은 묶음 업종만 탭으로 (예: 피자 | 햄버거)
    var act = null; all.forEach(function (c) { if (!act && c.m.some(function (x) { return /cate_no=(\d+)/.exec(x.h)[1] == cur; })) act = c; });
    if (act) {
      el.classList.add('collapsed');
      var sub = document.createElement('div'); sub.className = 'aw-ind-sub';
      sub.innerHTML = '<b>' + esc(act.n) + '</b>' + (act.m.length > 1 ? act.m.map(function (x) { var on = /cate_no=(\d+)/.exec(x.h)[1] == cur; return '<a class="aw-ichip' + (on ? ' on' : '') + '" href="' + esc(x.h) + '">' + esc(x.n.replace(/전문점$/, '')) + '<i>' + x.c + '</i></a>'; }).join('') : '') +
        '<button type="button" class="aw-ind-more">다른 업종 보기 ▾</button>';
      el.insertBefore(sub, el.children[1]);
      $('.aw-ind-more', sub).onclick = function () { var c = el.classList.toggle('collapsed'); this.textContent = c ? '다른 업종 보기 ▾' : '접기 ▴'; };
    }
    var list = $('ul.menuCategory', box) || box.firstElementChild;
    list.parentNode.insertBefore(el, list); $$('ul.menuCategory', box).forEach(function (u) { u.classList.add('aw-ind-old'); });
    // 모바일: 묶음 탭 → 한 묶음씩
    var tabs = $$('.aw-ind-tabs button', el), secs = $$('.aw-ind-grid section', el);
    function pick(g) { tabs.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-g') == g); }); secs.forEach(function (s) { s.classList.toggle('sel', s.getAttribute('data-g') == g); }); }
    var onSec = $('.aw-ichip.on', el); pick(onSec && onSec.closest('section') ? onSec.closest('section').getAttribute('data-g') : (tabs[0] && tabs[0].getAttribute('data-g')));
    tabs.forEach(function (b) { b.onclick = function () { pick(b.getAttribute('data-g')); }; });
    // 검색
    var q = $('.aw-ind-q input', el);
    q.oninput = function () {
      var k = indKey(q.value), any = false; el.classList.toggle('searching', !!k); if (k) el.classList.remove('collapsed');
      $$('.aw-ind-grid .aw-ichip', el).forEach(function (a) { var hit = !k || a.getAttribute('data-k').indexOf(k) >= 0; a.classList.toggle('hide', !hit); if (k && hit) any = true; });
      secs.forEach(function (s) { s.classList.toggle('hide', !!k && !$('.aw-ichip:not(.hide)', s)); });
      $('.aw-ind-none', el).hidden = !k || any;
    };
    el.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.aw-ichip'); if (!a) return;
      try { var d = JSON.parse(a.getAttribute('data-ind')); d.back = location.pathname + location.search; sessionStorage.setItem('aw-ind', JSON.stringify(d)); } catch (x) { }
    });
  }
  // 묶음 칩으로 들어온 업종 페이지: 같은 묶음 안의 업종을 탭으로
  function indTabs() {
    var d; try { d = JSON.parse(sessionStorage.getItem('aw-ind') || 'null'); } catch (x) { } if (!d || !d.m) return;
    var cur = curCate(); if (!cur || !d.m.some(function (x) { return /cate_no=(\d+)/.exec(x.h)[1] == cur; }) || $('.aw-ind') || $('.aw-indsub')) return;
    var host = $('.xans-product-menupackage') || $('#contents'); if (!host) return;
    var el = document.createElement('div'); el.className = 'aw-indsub aw-page';
    el.innerHTML = '<a class="bk" href="' + esc(d.back || 'javascript:history.back()') + '">← 업종 다시 고르기</a><b>' + esc(d.n) + '</b>' +
      (d.m.length > 1 ? d.m.map(function (x) { var on = /cate_no=(\d+)/.exec(x.h)[1] == cur; return '<a class="aw-ichip' + (on ? ' on' : '') + '" href="' + esc(x.h) + '">' + esc(x.n.replace(/전문점$/, '')) + '<i>' + x.c + '</i></a>'; }).join('') : '');
    host.insertBefore(el, host.firstChild);
  }

  function init() {
    css();
    if (!$('.aw-root')) header();
    if (!$('.aw-quick')) quick();
    var ap = $('#adall-allproducts'); if (ap) allProducts(ap);
    var mn = $('#adall-main'); if (mn) mainSections(mn);
    try { industries(); indTabs(); } catch (e) { if (window.console) console.warn('aw-ind', e); }
    if (!$('link[rel="icon"][href*="favicon"]')) { var ic = document.createElement('link'); ic.rel = 'icon'; ic.href = ASSET + 'img/brand/favicon.png'; document.head.appendChild(ic); }
  }
  // 디자인 보관함 미리보기(/skin-skinNN/) 중에는 내부 링크도 같은 스킨으로 이동
  var PV = (location.pathname.match(/^\/skin-[^/]+/) || [''])[0];
  if (PV) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href'); if (!h || h.charAt(0) !== '/' || h.charAt(1) === '/' || h.indexOf(PV + '/') === 0) return;
    a.setAttribute('href', PV + h);
  }, true);
  window.adallSkin = { menu: MENU, allProducts: allProducts, mainSections: mainSections };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
