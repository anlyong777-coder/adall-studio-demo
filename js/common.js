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
  if (!PRODUCTS) PRODUCTS = await api('/api/public/products');
  return PRODUCTS;
}
const productBy = code => (PRODUCTS || []).find(p => p.code === code);
function minPrice(p) { const t = (p.price_table || []).map(r => Number(r.price)).filter(Boolean); return t.length ? Math.min(...t) : 0; }

const CAT_STYLE = {
  '종이자석': ['#ff5a1f', '자'], '자석스티커': ['#f76707', '석'], '차량용자석': ['#1c7ed6', '차'], '명함': ['#495057', '명'], '쿠폰': ['#e64980', '쿠'],
  '스티커': ['#7048e8', '스'], '포스트잇': ['#fab005', '포'], '전단지': ['#12b886', '전'], '메뉴판': ['#c92a2a', '메'], '포스터': ['#1098ad', '포'],
  '세팅지': ['#5c940d', '세'], '봉투': ['#868e96', '봉'], '배너/현수막': ['#364fc7', '현'], '디자인 서비스': ['#ae3ec9', '디'], '서식/빌지': ['#495057', '빌']
};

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
  const header = document.createElement('div');
  header.innerHTML = `
  <div class="topbar"><div class="wrap"><span>${esc(site.tagline)} · 고객센터 ${esc(site.phone)}</span>
    <div class="links">${site.shop_url ? `<a href="${esc(site.shop_url)}">${esc(site.brand)} 쇼핑몰</a>` : ''}<a href="track.html">주문조회 · 시안확인</a>${site.kakao_url ? `<a href="${esc(site.kakao_url)}" target="_blank">카카오톡 상담</a>` : ''}<a href="https://github.com/anlyong777-coder/adall-studio" target="_blank">관리자(Codespaces)</a></div></div></div>
  <header class="site"><div class="wrap main">
    <a class="logo" href="index.html"><span class="mark">${esc((site.brand || 'A')[0])}</span>${esc(site.brand)}<small>스튜디오</small></a>
    <form class="searchbox" action="templates.html"><input name="q" placeholder="업종이나 상품으로 검색해보세요 (예: 치킨 자석, 태권도 전단)" value="${esc(qs('q') || '')}"><button aria-label="검색">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form>
    <div class="hdr-actions">
      <a href="track.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h13v10H3zM16 10h3l2 3v4h-5"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg>주문·배송</a>
      <a href="track.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>시안확인</a>
      ${site.shop_url ? `<a href="${esc(site.shop_url)}/order/basket.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 4h2l2.4 11h11L21 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>장바구니</a>` : ''}
    </div>
  </div>
  <nav class="gnb"><div class="wrap">
    <a href="index.html" class="${active === 'home' ? 'on' : ''}">홈</a>
    <a href="templates.html" class="${active === 'templates' ? 'on' : ''}">템플릿으로 직접 만들기</a>
    <a href="samples.html" class="${active === 'samples' ? 'on' : ''}">디자인 샘플</a>
    <a href="request.html" class="strong ${active === 'request' ? 'on' : ''}">디자인 의뢰</a>
    <span class="sep"></span>
    ${(site.categories || []).map(c => `<a href="templates.html?cat=${encodeURIComponent(c.category)}" class="${qs('cat') === c.category ? 'on' : ''}">${esc(c.category)}</a>`).join('')}
  </div></nav></header>`;
  document.body.prepend(...header.children);
  const footer = document.createElement('footer');
  footer.className = 'site';
  footer.innerHTML = `<div class="wrap">
    <div class="cs"><div>고객센터<b>${esc(site.phone)}</b>${esc(site.hours)}</div>${site.bank ? `<div>입금계좌<b style="font-size:16px;margin-top:6px">${esc(site.bank)}</b></div>` : ''}</div>
    <div>${esc(site.biz_info)}</div><div class="mt8">© ${new Date().getFullYear()} ${esc(site.brand)}. All rights reserved.</div></div>`;
  document.body.appendChild(footer);
  return site;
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
