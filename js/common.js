// 고객 화면 공통 스크립트
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = n => (Number(n) || 0).toLocaleString('ko-KR') + '원';
const qs = k => new URLSearchParams(location.search).get(k);
// 저장소 접근 (시크릿 모드 등에서 실패해도 멈추지 않도록)
const mkStore = name => ({
  get(k, d = null) { try { const v = window[name].getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { window[name].setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { window[name].removeItem(k); } catch { } }
});
const LS = mkStore('localStorage'), SS = mkStore('sessionStorage');

async function api(path, opts = {}) {
  const o = { ...opts, headers: { ...(opts.headers || {}) } };
  if (o.body && typeof o.body !== 'string') { o.body = JSON.stringify(o.body); o.headers['Content-Type'] = 'application/json'; }
  const r = await fetch(path, o);
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) throw new Error((data && data.error) || `오류 (${r.status})`);
  return data;
}

function toast(msg, err = false) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  const d = document.createElement('div'); d.textContent = msg; if (err) d.className = 'err';
  t.appendChild(d); setTimeout(() => d.remove(), err ? 4500 : 2600);
}

function modal(title, bodyHtml, { size = '', foot = '' } = {}) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${size}"><div class="mh"><h3>${title}</h3><button class="x" aria-label="닫기">×</button></div><div class="mb">${bodyHtml}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
  const close = () => bg.remove();
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  $('.x', bg).onclick = close;
  document.body.appendChild(bg);
  return { el: bg, close };
}

function fileToDataUrl(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
async function uploadFiles(files, onProgress) {
  const out = [];
  for (const [i, f] of [...files].entries()) {
    if (f.size > 30 * 1024 * 1024) { toast(`${f.name}: 30MB 이하만 업로드할 수 있어요.`, true); continue; }
    onProgress && onProgress(i, files.length, f.name);
    const data = await fileToDataUrl(f);
    out.push(await api('/api/public/upload', { method: 'POST', body: { data, name: f.name } }));
  }
  return out;
}

// ---- 사이트 설정 / 상품 캐시 ----
let SITE = null, PRODUCTS = null;
async function loadSite() {
  if (!SITE) { const c = await api('/api/public/config'); SITE = c.site; SITE.categories = c.categories; }
  return SITE;
}
async function loadProducts() {
  if (!PRODUCTS) {
    PRODUCTS = await api('/api/public/products');
    // 상품 분류를 애드올 쇼핑몰 카테고리 이름으로 맞춤
    PRODUCTS.forEach(p => { if (MENU_GROUP_OF[p.code]) p.category = MENU_GROUP_OF[p.code]; });
  }
  return PRODUCTS;
}
const productBy = code => (PRODUCTS || []).find(p => p.code === code);
function minPrice(p) { const t = (p.price_table || []).map(r => Number(r.price)).filter(Boolean); return t.length ? Math.min(...t) : 0; }
// 카페24 상품 연결: 가격표 행(r.c24 = 카페24 상품번호, r.v = 옵션 구분값 '|' 구분, r.opt = 카페24에서 고를 옵션, r.quote = 견적 후 결제)
const rowVarOk = (r, opts) => !r.v || String(r.v).split('|').every(x => Object.values(opts || {}).includes(x));
const sizeRows = (p, size, opts) => (p.price_table || []).filter(r => r.size === size && rowVarOk(r, opts));
const priceRow = (p, size, qty, opts) => sizeRows(p, size, opts).find(r => Number(r.qty) === Number(qty));
const qtyUnit = (p, q) => p.unit || (p.price_table || []).find(r => r.unit)?.unit || (Number(q) >= 100 ? '장' : '개');
const shopProductUrl = (no, extra = '') => `${shopBase()}/product/detail.html?product_no=${no}${extra}`;

const CAT_STYLE = {
  '종이자석': ['#ff5a1f', '자'], '자석스티커': ['#f76707', '석'], '차량용자석': ['#1c7ed6', '차'], '명함': ['#495057', '명'], '쿠폰': ['#e64980', '쿠'],
  '스티커': ['#7048e8', '스'], '포스트잇': ['#fab005', '포'], '전단지': ['#12b886', '전'], '메뉴판': ['#c92a2a', '메'], '포스터': ['#1098ad', '포'],
  '세팅지': ['#5c940d', '세'], '봉투': ['#868e96', '봉'], '배너/현수막': ['#364fc7', '현'], '디자인 서비스': ['#ae3ec9', '디'], '서식/빌지': ['#495057', '빌'],
  '종이자석전단지': ['#ff5a1f', '자'], '판촉물': ['#f08c00', '판'], '서식지': ['#495057', '서'], '명함/쿠폰': ['#495057', '명'], '상업인쇄물': ['#1098ad', '상'],
  '실사출력': ['#364fc7', '실'], '기타인쇄물': ['#5c940d', '기'], '디자인서비스': ['#ae3ec9', '디'], '마케팅서비스': ['#e64980', '마'], '정책자금 컨설팅': ['#0ca678', '정'], '업종전문상품': ['#3b5bdb', '업']
};

// ---- 애드올 쇼핑몰(ad-all.co.kr) 전체 카테고리 ----
// 항목: [상품명, 카페24 분류번호(cate_no), 스튜디오 상품코드(있으면 템플릿으로 바로 만들기)]
const ADALL_MENU = [
  { g: '종이자석전단지', items: [['단면종이자석전단지', 30, 'magnet1'], ['양면종이자석전단지', 316, 'magnet2'], ['부동산종이자석', 2846, 'magnet-realty'], ['중국집메뉴판', 117, 'menu-china']] },
  { g: '자석스티커', items: [['통자석스티커', 31, 'magnet-sticker'], ['차량용자석', 35, 'car-magnet'], ['자석간판/현관문스티커', 2847]] },
  { g: '스티커', items: [['일반스티커', 70, 'sticker'], ['도무송스티커', 71], ['신매직스티커', 270], ['배달리뷰스티커', 2841, 'review-sticker'], ['손글씨포스트잇', 2839, 'postit'], ['손글씨스티커', 2836]] },
  { g: '전단지', items: [['단면전단지', 36, 'flyer1'], ['양면전단지', 36, 'flyer2']] },
  { g: '봉투', items: [['컬러소봉투', 286, 'envelope'], ['컬러대봉투', 285], ['흑백소봉투', 289], ['흑백대봉투', 287]] },
  { g: '판촉물', items: [['오프너', 34], ['부채', 272], ['이쑤시개', 271]] },
  // 애드올기프트(adall7.co.kr) 판촉물·기프트 대분류: [이름, -, -, 링크, 대표사진]
  { g: '기프트·판촉물', site: 'https://adall7.co.kr', items: [
    ['휴대폰용품', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=012', 'https://adall7.co.kr/data/goods/754551/thumb-7s5wvndL69ChjGej6lfSxZdesPaS4L_202x202.jpg'],
    ['USB/전자기기', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=003', 'https://adall7.co.kr/data/goods/654781/thumb-yr5R1bgFkk5mZlPlrjrgFDfTtd8CV1_202x202.jpg'],
    ['가정/생활', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=005', 'https://adall7.co.kr/data/goods/454787/thumb-aeubSbFK2Ly11v4QTYkCDK3dD5s1z6_202x202.jpg'],
    ['수건/타올', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=011', 'https://adall7.co.kr/data/goods/593491/thumb-L82UBUwTSjqlJNfULSSljpP44hEpjk_202x202.jpg'],
    ['주방용품·텀블러', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=009', 'https://adall7.co.kr/data/goods/621709/thumb-4QmxZX2qh7PWJWFEKXScMXcwfHKpCR_202x202.png'],
    ['가방/지갑/모자', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=002', 'https://adall7.co.kr/data/goods/517111/thumb-ZqeNyJLcQHvLblteP3U7Reh5YbfyDn_202x202.jpg'],
    ['사무/문구/완구', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=001', 'https://adall7.co.kr/data/goods/168372/thumb-SsMC8VFHJZGjdJeutwACrk3ekWF9me_202x202.jpg'],
    ['건강/여행/레저', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=004', 'https://adall7.co.kr/data/goods/732992/thumb-vBB97wgnZVQkZ4umcyKAc8jWufzsQK_202x202.jpg'],
    ['우산', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=010', 'https://adall7.co.kr/data/goods/765876/thumb-c75PLjBzTDgGbPJH1XhvAMz3adWv79_202x202.png'],
    ['상패/트로피', 0, '', 'https://adall7.co.kr/shop/list.php?ca_id=006', 'https://adall7.co.kr/data/goods/942149/thumb-gy3hs13nX7spmACD3rVDZ79X3YB3Rj_202x202.jpg']] },
  { g: '서식지', items: [['빌지', 112, 'billji'], ['NCR지', 113, 'billji']] },
  { g: '명함/쿠폰', items: [['명함', 33, 'card2'], ['쿠폰', 273, 'coupon'], ['스크래치복권', 116]], extra: ['card1'] },
  { g: '상업인쇄물', items: [['카달로그/브로셔', 275], ['리플렛/팜플렛', 274], ['포스터', 276, 'poster']] },
  { g: '실사출력', items: [['A형철재입간판', 537], ['유포지/켈지', 277], ['배너', 115, 'banner'], ['현수막', 38, 'placard'], ['에어간판', 2870]] },
  { g: '기타인쇄물', items: [['상품권', 118], ['테이블 세팅지', 114, 'table-setting']] },
  { g: '디자인서비스', items: [['로고디자인', 2849, 'logo'], ['홈페이지형블로그', 2850], ['상세페이지디자인', 2856], ['배너디자인', 2857]] },
  { g: '마케팅서비스', items: [['아일육 마케팅 교육', 2884], ['애드올X장사닥터', 2854], ['마케팅', 2890]] },
  { g: '정책자금 컨설팅', items: [['정책·보조자금 컨설팅', 2858]] },
  { g: '업종전문상품', items: [['통신사/대리점 전용상품', 2848], ['선거홍보물', 2871]] }
];
// 쇼핑몰 분류별 대표 사진 (ad-all.co.kr/web/product/medium/...)
const SHOP_THUMB = { 30: '202410/5a497a4724b656aeca5d1ef72ce9f429.jpg', 316: '202407/b556323c20e059ce0439ed1c7ccce9d9.jpg', 2846: '202405/bdb7d2d65bf909adddae9d46bc21d54e.jpg', 117: '202105/65b75b68a9a7a4af9e21ff3d9732ee46.jpg',
  31: '202407/39cba5fae490a8f174be7cda27098360.jpg', 35: '202611/676e476cdb49f11feabfe6e1f3c9f23a.png', 2847: '202410/b2185287e7293787fc44c8e2dbfaaae5.jpg', 70: '202407/9478e92cfa96d0f61a644d09f4f73dfe.jpg',
  71: '202301/08e45317d73be2920521ac60797079a6.jpg', 270: '202105/271592105f2ba6a61820233391889860.jpg', 2841: '202106/e7a40c5d46909b132f17f0dc97ce8e41.jpg', 2839: '202508/03adfc11e24b4d743341ed5753267ba5.jpg',
  2836: '202410/8cd2d9b34e715895c10b9136210e7b2c.jpg', 36: '202107/8aacb1b5bad7d9a25ba0b65564860ca0.jpg', 286: '202105/ce77c6649d2e8086744d7a27b5f2f8f4.jpg', 285: '202107/2f5b0692de0601f78e5ad2026feee0ff.jpg',
  289: '202105/ce77c6649d2e8086744d7a27b5f2f8f4.jpg', 287: '202105/cb5b56a8f3b1689aeeff307825e1c805.jpg', 34: '202508/4b8ea4c573f388935b1074170f89211b.jpg', 272: '202107/7e29d27aa2f303edd6962cee8133f679.jpg',
  271: '202105/8191b5ce803186fc2c98c0ae15653145.jpg', 112: '202105/19eea992274657638479863db35a8f4a.jpg', 113: '202108/4718ac13c85e95675fe1f9d37121e2e2.jpg', 33: '202108/8515972dba558368e2fee460013f14c5.jpg',
  273: '202105/b36b8908f0f343e952bdee5aaf50e969.jpg', 116: '202110/b95d19d78382861c255a4fa428d71ca1.jpg', 275: '202105/810613a9cfba471a7a3755f8559ce0e6.jpg', 274: '202105/f7fa87546b2ef35a67b09e6399a27c3a.jpg',
  276: '202302/b61376b9114abb69d9fe2d6bd3725b43.jpg', 537: '202105/e0087f3b539abfe6ce69db87afc6b06f.jpg', 277: '202105/8c0a3bc961ddbcd714481f76c8cc41d7.jpg', 115: '202105/3936e6532c25b7711dc2bea2bea96c59.jpg',
  38: '202105/9d763b71b7fe154161df60f653f16e72.jpg', 2870: '202403/c972b6f8227ea37556eef9b807c34c5c.jpg', 118: '202105/a87ab0af1c6888115b65b868f99349d6.jpg', 114: '202105/e9a3d4b457d6fc734bab42bf6afc5e21.jpg',
  2849: '202507/2cad9a1fb9e467a31138580a33ae05dd.png', 2850: '202501/33c89b50fef5b5c7e0ccb171ff969d22.jpg', 2856: '202306/075ab5eeb9e92c49f24635f4229b2f86.jpg', 2857: '202501/aa088ed37859d85910356774d171d311.jpg',
  2884: '202505/f0d9008e23eed83e047dc1cad1a9d580.jpg', 2854: '202509/4a6f343bc9bc66488e4e04f39f2977e5.jpg', 2890: '202501/4bf36f1619d58fe664c601ec978b4110.jpg', 2858: '202610/988d06524e0c97f37cc6d43a21a34944.png',
  2848: '202206/17ac52f890037787dc4f9a6ae69fff7a.jpg', 2871: '202403/1ca879b93cf2a80b846243f727aa34e2.jpg' };
const MENU_GROUP_OF = {};
ADALL_MENU.forEach(m => { m.items.forEach(i => { if (i[2] && !MENU_GROUP_OF[i[2]]) MENU_GROUP_OF[i[2]] = m.g; }); (m.extra || []).forEach(c => { MENU_GROUP_OF[c] = m.g; }); });
const shopBase = () => ((SITE && SITE.shop_url) || 'https://ad-all.co.kr').replace(/\/$/, '');
const shopListUrl = n => `${shopBase()}/product/list.html?cate_no=${n}`;
const shopThumb = n => SHOP_THUMB[n] ? `https://ad-all.co.kr/web/product/medium/${SHOP_THUMB[n]}` : '';
const itemThumb = i => i[4] || shopThumb(i[1]);
const menuItemUrl = i => i[2] ? `templates.html?product=${i[2]}` : (i[3] || shopListUrl(i[1]));
const menuItemAttr = i => i[2] ? '' : ' target="_blank" rel="noopener"';
const menuGroupUrl = (m, k) => m.items.some(i => i[2]) ? `templates.html?cat=${encodeURIComponent(m.g)}` : `products.html#g${k}`;

// ---- 최근 본 상품 + 오른쪽 퀵메뉴 (애드올기프트 스타일) ----
function rememberProduct(code) {
  if (!code) return;
  const list = (LS.get('recent_products', []) || []).filter(c => c !== code);
  list.unshift(code); LS.set('recent_products', list.slice(0, 6));
}
async function renderQuick(site) {
  if (qs('product')) rememberProduct(qs('product'));
  const q = document.createElement('aside');
  q.className = 'quick';
  const ic = {
    cart: '<path d="M3 4h2l2.4 11h11L21 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    proof: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    truck: '<path d="M3 7h13v10H3zM16 10h3l2 3v4h-5"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
    gift: '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/>'
  };
  const svg = k => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${ic[k]}</svg>`;
  q.innerHTML = `
    ${site.shop_url ? `<a class="q c1" href="${esc(site.shop_url)}/order/basket.html">${svg('cart')}장바구니</a>` : ''}
    <a class="q c2" href="track.html">${svg('proof')}시안확인</a>
    <a class="q c3" href="track.html">${svg('truck')}주문조회</a>
    <a class="q c4" href="https://blog.naver.com/8567533" target="_blank" rel="noopener"><b>blog</b>블로그</a>
    <a class="q c5" href="https://adall7.co.kr" target="_blank" rel="noopener">${svg('gift')}기프트</a>
    <div class="recent"><div class="rt">최근 본</div><div class="rl" id="recentList"><span class="none">없음</span></div></div>
    <button type="button" class="q top" aria-label="맨 위로">▲<br>TOP</button>`;
  document.body.appendChild(q);
  q.querySelector('.top').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  const codes = LS.get('recent_products', []) || [];
  if (codes.length) {
    const ps = await loadProducts().catch(() => []);
    const items = codes.map(c => ps.find(p => p.code === c)).filter(Boolean).slice(0, 3);
    if (items.length) $('#recentList').innerHTML = items.map(p => `<a href="templates.html?product=${p.code}" title="${esc(p.name)}"><img src="${productPhoto(p)}" alt="${esc(p.name)}"></a>`).join('');
  }
}

// ---- 업종 사진 (AI 생성, /img/ai/i-*.jpg) ----
const IND_PHOTO = { '치킨': 'chicken', '피자': 'pizza', '중식': 'chinese', '카페': 'cafe', '한식': 'korean', '분식': 'snack', '고기집': 'meat', '족발': 'jokbal',
  '영어': 'english', '수학': 'math', '체육': 'taekwondo', '미술': 'art', '음악': 'piano', '청소': 'clean', '인테리어': 'interior', '부동산': 'realty',
  '미용': 'hair', '네일': 'nail', '헬스': 'fitness', '병원': 'clinic', '이사': 'moving', '자동차': 'car', '세탁': 'laundry', '꽃집': 'flower' };
const indPhoto = name => IND_PHOTO[name] ? `img/ai/i-${IND_PHOTO[name]}.jpg` : '';
const productPhoto = p => p?.thumb || '';

// ---- 헤더 / 푸터 ----
async function renderChrome(active = '') {
  const site = await loadSite();
  document.title = document.title || site.brand;
  if (!document.querySelector('link[rel="icon"]')) { const ic = document.createElement('link'); ic.rel = 'icon'; ic.href = 'img/brand/favicon.png'; document.head.appendChild(ic); }
  const header = document.createElement('div');
  header.innerHTML = `
  <div class="topbar"><div class="wrap"><span>${esc(site.tagline)} · 고객센터 ${esc(site.phone)}</span>
    <div class="links">${site.shop_url ? `<a href="${esc(site.shop_url)}">${esc(site.brand)} 쇼핑몰</a>` : ''}<a href="track.html">주문조회 · 시안확인</a>${site.kakao_url ? `<a href="${esc(site.kakao_url)}" target="_blank">카카오톡 상담</a>` : ''}<a href="https://github.com/anlyong777-coder/adall-studio" target="_blank">관리자(Codespaces)</a></div></div></div>
  <header class="site"><div class="wrap main">
    <a class="logo" href="index.html" aria-label="${esc(site.brand)} 스튜디오 홈"><img class="lg-mark" src="img/brand/logo-mark.png" alt=""><img class="lg-word" src="img/brand/logo-word.png" alt="ADALL ${esc(site.brand)}"><small>스튜디오</small></a>
    <form class="searchbox" action="templates.html"><input name="q" placeholder="업종이나 상품으로 검색해보세요 (예: 치킨 자석, 태권도 전단)" value="${esc(qs('q') || '')}"><button aria-label="검색">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form>
    <div class="hdr-actions">
      <a href="track.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h13v10H3zM16 10h3l2 3v4h-5"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg>주문·배송</a>
      <a href="track.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>시안확인</a>
      ${site.shop_url ? `<a href="${esc(site.shop_url)}/order/basket.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 4h2l2.4 11h11L21 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>장바구니</a>` : ''}
    </div>
  </div>
  <nav class="gnb" id="gnb"><div class="wrap">
    <button type="button" class="allbtn ${active === 'products' ? 'on' : ''}" id="allBtn" aria-expanded="false" aria-controls="mega"><span class="hb"><i></i><i></i><i></i></span>전체 상품</button>
    <div class="gnb-links" id="gnbLinks">
      <a href="index.html" class="${active === 'home' ? 'on' : ''}">홈</a>
      <a href="templates.html" class="${active === 'templates' && !qs('cat') && !qs('product') ? 'on' : ''}">템플릿으로 직접 만들기</a>
      <a href="samples.html" class="${active === 'samples' ? 'on' : ''}">디자인 샘플</a>
      <a href="request.html" class="strong ${active === 'request' ? 'on' : ''}">디자인 의뢰</a>
      <span class="sep"></span>
      ${ADALL_MENU.map((m, k) => `<a class="gcat ${qs('cat') === m.g ? 'on' : ''}" data-g="${k}" href="${menuGroupUrl(m, k)}">${esc(m.g)}</a>`).join('')}
    </div>
  </div>
  <div class="mega" id="mega" hidden><div class="wrap">
    <div class="mega-grid">${ADALL_MENU.map((m, k) => `<div class="mg"><a class="mh" href="${menuGroupUrl(m, k)}">${esc(m.g)}</a>${m.items.map(i => `<a href="${menuItemUrl(i)}"${menuItemAttr(i)}>${esc(i[0])}${i[2] ? '' : '<span class="ext">↗</span>'}</a>`).join('')}</div>`).join('')}</div>
    <div class="mega-foot"><span class="muted">↗ 표시 상품은 애드올 쇼핑몰에서 바로 주문할 수 있어요. 나머지는 템플릿으로 직접 만들 수 있어요.</span><a class="btn primary" href="products.html">전체 상품 한눈에 보기 →</a></div>
  </div></div>
  <div class="gdrop" id="gdrop" hidden></div>
  </nav></header>`;
  document.body.prepend(...header.children);
  initGnb();
  const footer = document.createElement('footer');
  footer.className = 'site';
  footer.innerHTML = `<div class="wrap"><img class="ft-logo" src="img/brand/logo-word.png" alt="ADALL ${esc(site.brand)}">
    <div class="cs"><div>고객센터<b>${esc(site.phone)}</b>${esc(site.hours)}</div>${site.bank ? `<div>입금계좌<b style="font-size:16px;margin-top:6px">${esc(site.bank)}</b></div>` : ''}</div>
    <div>${esc(site.biz_info)}</div><div class="mt8">© ${new Date().getFullYear()} ${esc(site.brand)}. All rights reserved.</div></div>`;
  document.body.appendChild(footer);
  renderQuick(site).catch(() => {});
  return site;
}

// ---- 상단 메뉴: 전체 상품(메가메뉴) / 분류별 펼침 / 잘리는 메뉴 숨김 ----
function initGnb() {
  const nav = $('#gnb'), btn = $('#allBtn'), mega = $('#mega'), links = $('#gnbLinks'), drop = $('#gdrop');
  if (!nav || !btn) return;
  const desktop = () => innerWidth > 720 && matchMedia('(hover: hover)').matches;
  let pinned = false, tMega = 0, tDrop = 0;
  const openMega = () => { clearTimeout(tMega); hideDrop(); mega.hidden = false; btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
  const closeMega = () => { mega.hidden = true; pinned = false; btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => { if (!mega.hidden && pinned) closeMega(); else { openMega(); pinned = true; } });
  btn.addEventListener('mouseenter', () => { if (desktop()) openMega(); });
  btn.addEventListener('mouseleave', () => { if (!pinned) tMega = setTimeout(closeMega, 220); });
  mega.addEventListener('mouseenter', () => clearTimeout(tMega));
  mega.addEventListener('mouseleave', () => { if (!pinned) tMega = setTimeout(closeMega, 220); });
  document.addEventListener('click', e => { if (!mega.hidden && !nav.contains(e.target)) closeMega(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMega(); hideDrop(); } });
  // 분류에 마우스를 올리면 하위 상품 펼침
  function hideDrop() { clearTimeout(tDrop); drop.hidden = true; }
  $$('.gcat', links).forEach(a => {
    a.addEventListener('mouseenter', () => {
      if (!desktop() || !mega.hidden) return;
      clearTimeout(tDrop);
      const m = ADALL_MENU[a.dataset.g];
      drop.innerHTML = m.items.map(i => `<a href="${menuItemUrl(i)}"${menuItemAttr(i)}>${esc(i[0])}${i[2] ? '' : '<span class="ext">↗</span>'}</a>`).join('');
      const nr = nav.getBoundingClientRect(), ar = a.getBoundingClientRect();
      drop.hidden = false;
      drop.style.left = Math.max(0, Math.min(ar.left - nr.left, nr.width - drop.offsetWidth - 8)) + 'px';
    });
    a.addEventListener('mouseleave', () => { tDrop = setTimeout(hideDrop, 180); });
  });
  drop.addEventListener('mouseenter', () => clearTimeout(tDrop));
  drop.addEventListener('mouseleave', () => { tDrop = setTimeout(hideDrop, 180); });
  // 한 줄에 다 안 들어가는 분류는 반쯤 잘려 보이지 않게 통째로 숨김 (전체 상품 메뉴에서 모두 보임)
  const fit = () => {
    const cats = $$('.gcat', links);
    cats.forEach(a => { a.style.display = ''; });
    if (innerWidth <= 720) return;
    const right = links.getBoundingClientRect().right;
    let cut = false;
    cats.forEach(a => { if (cut || a.getBoundingClientRect().right > right + 0.5) { a.style.display = 'none'; cut = true; } });
  };
  fit();
  addEventListener('resize', fit);
  if (document.fonts) document.fonts.ready.then(fit);
}

// ---- 폰트 / 템플릿 썸네일 렌더링 ----
const EDITOR_FONTS = ['Noto Sans KR', 'Black Han Sans', 'Do Hyeon', 'Jua', 'Nanum Myeongjo', 'Nanum Pen Script', 'Nanum Gothic', 'Gothic A1', 'Gowun Dodum', 'Gaegu'];
let fontsReady = null;
function ensureFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all(EDITOR_FONTS.flatMap(f => [document.fonts.load(`400 40px "${f}"`, '가A1'), document.fonts.load(`700 40px "${f}"`, '가A1')]))
      .catch(() => {}).then(() => new Promise(r => setTimeout(r, 50)));
  }
  return fontsReady;
}

// Fabric 5.3 은 styles 가 없는 텍스트를 불러오면 오류가 나므로 보정
function fixPage(pg) {
  (pg?.objects || []).forEach(o => { if (['textbox', 'i-text', 'text'].includes(o.type) && !o.styles) o.styles = []; });
  return pg;
}
// 구글 웹폰트는 글자 묶음별로 나눠 받으므로, 디자인에 쓰인 글자를 미리 불러오기
async function loadFontsFor(pg) {
  const jobs = [];
  for (const o of pg?.objects || []) {
    if (!o.text || !o.fontFamily) continue;
    const w = o.fontWeight === 'bold' || Number(o.fontWeight) >= 700 ? '700' : '400';
    jobs.push(document.fonts.load(`${w} 40px "${o.fontFamily}"`, o.text).catch(() => { }));
  }
  await Promise.all(jobs);
}
async function renderPage(page, width, height, maxPx = 520, opts = {}) {
  await ensureFonts();
  fixPage(page);
  await loadFontsFor(page);
  const scale = Math.min(maxPx / width, maxPx / height);
  const el = document.createElement('canvas');
  const sc = new fabric.StaticCanvas(el, { width: Math.round(width * scale), height: Math.round(height * scale), renderOnAddRemove: false, enableRetinaScaling: false });
  await new Promise(res => sc.loadFromJSON(page, res));
  sc.setZoom(scale);
  sc.renderAll();
  const url = sc.toDataURL({ format: opts.format || 'jpeg', quality: 0.86 });
  sc.dispose();
  return url;
}

// 템플릿 카드 썸네일: 서버 캐시가 없으면 렌더링 후 서버에 저장
const thumbQueue = [];
let thumbBusy = false;
function queueThumb(t, imgEl) {
  thumbQueue.push([t, imgEl]);
  if (!thumbBusy) runThumbs();
}
async function runThumbs() {
  thumbBusy = true;
  while (thumbQueue.length) {
    const [t, img] = thumbQueue.shift();
    try {
      const pages = typeof t.pages === 'string' ? JSON.parse(t.pages) : t.pages;
      const url = await renderPage(pages[0], t.width, t.height, 440);
      img.src = url; img.classList.remove('skeleton');
      api(`/api/public/templates/${t.id}/thumb`, { method: 'POST', body: { thumb: url } }).catch(() => {});
    } catch (e) { console.warn(e); }
    await new Promise(r => setTimeout(r, 10));
  }
  thumbBusy = false;
}
function templateCard(t, product) {
  const round = product?.sizes?.find(s => s.label === t.size_label)?.shape === 'circle';
  const a = document.createElement('a');
  a.className = 'tcard';
  a.href = `editor.html?template=${t.id}${qs('return') ? '&return=' + encodeURIComponent(qs('return')) : ''}`;
  a.innerHTML = `<div class="thumb ${round ? 'round' : ''}"><img alt="" ${t.thumb ? `src="${t.thumb}"` : 'class="skeleton" style="width:70%;aspect-ratio:' + (t.width / t.height) + '"'}>
    <div class="hover"><span class="btn primary sm">이 디자인으로 만들기</span></div></div>
    <div class="t">${esc(t.title.replace(/\s*\(.+\)$/, ''))}</div><div class="s">${esc(product?.name || t.product_code)} · ${esc(t.size_label)}</div>`;
  if (!t.thumb && t.pages) queueThumb(t, $('img', a));
  return a;
}

function pager(el, total, page, size, go) {
  const pages = Math.ceil(total / size);
  el.innerHTML = '';
  if (pages <= 1) return;
  const start = Math.max(1, page - 4), end = Math.min(pages, start + 9);
  const add = (label, p, on) => { const b = document.createElement('button'); b.textContent = label; if (on) b.className = 'on'; b.onclick = () => go(p); el.appendChild(b); };
  if (page > 1) add('‹', page - 1);
  for (let i = start; i <= end; i++) add(i, i, i === page);
  if (page < pages) add('›', page + 1);
}

function bindDropzone(zone, input, onFiles) {
  zone.addEventListener('click', () => input.click());
  input.addEventListener('change', () => { onFiles(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', e => onFiles(e.dataTransfer.files));
}

function lightbox(src) {
  const m = modal('크게 보기', `<img src="${src}" style="margin:auto;max-height:80vh">`, { size: 'lg' });
  return m;
}

// ===== 업종 묶음 (비즈하우스형): 업종을 8묶음으로 합쳐서 짧게. 카페24 키트(adall-skin.js)와 같은 기준 =====
const IND_GROUPS = [
  ['한식·고기', [['한식·백반', ['한식', '백반', '찌개']], ['고기·곱창', ['고기', '곱창']], ['족발·닭발', ['족발', '닭발']], ['탕·찜요리', ['탕요리', '찜요리']], ['도시락·죽', ['도시락', '죽']]]],
  ['배달·분식', [['치킨', ['치킨']], ['피자·햄버거', ['피자', '햄버거']], ['중식·탕수육', ['중식', '탕수육']], ['분식·돈까스', ['분식', '돈까스']], ['국수·냉면', ['국수', '냉면']]]],
  ['카페·주점·외식', [['카페·디저트', ['커피', '카페', '디저트', '베이커리']], ['회·초밥', ['회전문', '초밥', '횟집']], ['호프·주점', ['맥주', '호프', '주점']], ['기타 음식점', ['기타요리', '음식점기타']]]],
  ['학원·교육', [['입시·보습', ['수학', '영어', '단과', '입시']], ['공부방·과외', ['과외', '공부방', '독서', '논술']], ['유아·어린이', ['유아', '어린이']], ['예체능·스포츠', ['음악', '예능', '태권도', '스포츠', '미술', '체육']]]],
  ['뷰티·건강·병원', [['헤어·네일·피부', ['헤어', '네일', '피부', '미용']], ['헬스·요가', ['헬스', '요가', '필라테스']], ['애견·동물병원', ['애견', '동물', '애완']], ['병원·의료', ['의료', '병원', '한의원', '복지']]]],
  ['부동산·생활', [['부동산·분양', ['부동산', '분양']], ['인테리어·설비', ['인테리어', '누수', '설비', '수리', '청소', '시공']], ['이사·렌탈·배달', ['렌탈', '이사', '배달', '심부름', '운송']], ['세탁소', ['세탁']], ['자동차', ['자동차']]]],
  ['쇼핑·IT·금융', [['휴대폰·인터넷', ['핸드폰', '휴대폰', '인터넷', '통신']], ['컴퓨터·PC방', ['컴퓨터', 'pc방', '게임']], ['마트·식품', ['마트', '반찬', '식품', '유통']], ['의류·꽃집', ['의류', '패션', '꽃집']], ['매입·대출', ['거래', '매입', '판매', '대출', '파산']]]],
  ['종교·광고·기타', [['종교', ['종교']], ['광고·홍보', ['광고']], ['기타 업종', ['회사', '문화', '기타']]]]
];
function indKey(s) { return String(s || '').toLowerCase().replace(/[\s&/·,.()]/g, ''); }
// [{industry, c}] → [{g, chips:[{n, v:'피자,햄버거', c, members}]}]
function groupIndustries(inds) {
  const out = IND_GROUPS.map(([g, cs]) => ({ g, chips: cs.map(([n]) => ({ n, members: [], c: 0 })) }));
  for (const i of inds || []) {
    const k = indKey(i.industry); let hit = null;
    for (let gi = 0; gi < IND_GROUPS.length && !hit; gi++) for (let ci = 0; ci < IND_GROUPS[gi][1].length && !hit; ci++) if (IND_GROUPS[gi][1][ci][1].some(w => k.includes(w))) hit = out[gi].chips[ci];
    if (!hit) { hit = { n: i.industry, members: [], c: 0 }; out[out.length - 1].chips.push(hit); }
    hit.members.push(i.industry); hit.c += Number(i.c) || 0;
  }
  for (const g of out) { g.chips = g.chips.filter(c => c.members.length); for (const c of g.chips) c.v = c.members.join(','); }
  return out.filter(g => g.chips.length);
}
function indLabel(v, inds) { if (!v) return ''; for (const g of groupIndustries(inds)) for (const c of g.chips) if (c.v === v) return c.n; return v.split(',').join('·'); }
// 묶음형 업종 패널. mode 'side' = 사이드바 목록, 'bar' = 모바일 탭형
function indPanel(box, inds, cur, onPick, mode = 'side') {
  const groups = groupIndustries(inds);
  const chip = c => `<button type="button" class="ip-chip ${cur === c.v ? 'on' : ''}" data-v="${esc(c.v)}" title="${esc(c.members.join(' · '))}">${esc(c.n)}</button>`;
  if (mode === 'bar') {
    let sel = Math.max(0, groups.findIndex(g => g.chips.some(c => c.v === cur)));
    const draw = () => {
      box.innerHTML = `<div class="ip-tabs"><button type="button" class="ip-chip ${!cur ? 'on' : ''}" data-v="">전체 업종</button>${groups.map((g, i) => `<button type="button" class="ip-tab ${i === sel ? 'on' : ''}" data-g="${i}">${esc(g.g)}</button>`).join('')}</div><div class="ip-c">${groups[sel].chips.map(chip).join('')}</div>`;
      $$('.ip-tab', box).forEach(b => b.onclick = () => { sel = Number(b.dataset.g); draw(); });
      $$('.ip-chip', box).forEach(b => b.onclick = () => onPick(b.dataset.v));
    };
    return draw();
  }
  box.innerHTML = `<button type="button" class="ip-chip ip-allc ${!cur ? 'on' : ''}" data-v="">전체 업종</button>` + groups.map(g => `<div class="ip-g"><h5>${esc(g.g)}</h5><div class="ip-c">${g.chips.map(chip).join('')}</div></div>`).join('');
  $$('.ip-chip', box).forEach(b => b.onclick = () => onPick(b.dataset.v));
}
