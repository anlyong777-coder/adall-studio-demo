// 애드올 스튜디오 온라인 편집기 (Fabric.js 기반)
// 좌표 단위: 0.1mm. 캔버스 = 재단사이즈 + 재단여유(bleed)
(() => {
  const PROPS = ['name', 'selectable', 'evented', 'lockMovementX', 'lockMovementY', 'lockScalingX', 'lockScalingY', 'lockRotation', 'hasControls', 'splitByGrapheme', 'crossOrigin'];
  const SWATCHES = ['#000000', '#ffffff', '#1f2329', '#495057', '#868e96', '#d62828', '#ff5a1f', '#e85d04', '#ffc300', '#fab005', '#2b9348', '#2a9d8f', '#0077b6', '#1d3557', '#7b2cbf', '#d16b86', '#6f4e37', '#f6efe7'];
  const P = new URLSearchParams(location.search);
  const MODE = P.get('mode') === 'template' ? 'template' : 'customer';

  let site, product, size, W, H, bleed, safe, trim, safeBox, zoom = 1;
  let pages = [], cur = 0, template = null, designCode = P.get('design') || '', editToken = P.get('token') || '';
  let canvas, exporting = false, showGuides = true, loading = false, snapX = false, snapY = false, clipboard = null;
  const hist = {}; const histPos = {};

  fabric.Object.prototype.set({ transparentCorners: false, cornerColor: '#ff5a1f', cornerStrokeColor: '#fff', borderColor: '#ff5a1f', cornerStyle: 'circle', cornerSize: 11, padding: 4, borderScaleFactor: 1.5 });
  fabric.Textbox.prototype.set({ splitByGrapheme: true });

  // ---------- 초기화 ----------
  async function init() {
    site = await loadSite();
    $('#brand').textContent = site.brand; $('#logo .mark').textContent = (site.brand || 'A')[0];
    await loadProducts();
    const busy = showBusy('편집기를 준비하고 있어요...');
    try {
      await ensureFonts();
      let productCode = P.get('product'), sizeLabel = P.get('size'), loadedPages = null;
      if (designCode && editToken) {
        const d = await api(`/api/public/designs/${encodeURIComponent(designCode)}?token=${encodeURIComponent(editToken)}`);
        productCode = d.product_code; sizeLabel = d.size_label; loadedPages = d.pages;
        if (d.template_id) template = await api(`/api/public/templates/${d.template_id}`).catch(() => null);
      } else if (P.get('template') || P.get('tid')) {
        template = await api(`/api/public/templates/${P.get('template') || P.get('tid')}`);
        productCode = template.product_code; sizeLabel = sizeLabel || template.size_label; loadedPages = template.pages;
      }
      product = productBy(productCode) || PRODUCTS.find(p => p.editor_enabled);
      if (!product.sizes.length) throw new Error('이 상품은 온라인 편집을 지원하지 않습니다. 디자인 의뢰를 이용해주세요.');
      size = product.sizes.find(s => s.label === sizeLabel) || product.sizes[0];
      setGeometry();
      canvas = new fabric.Canvas('c', { preserveObjectStacking: true, backgroundColor: '#ffffff', selection: true, stopContextMenu: true, fireRightClick: true });
      bindCanvas();
      if (loadedPages) {
        pages = loadedPages.map(p => JSON.parse(JSON.stringify(p)));
        // 템플릿 사이즈와 선택 사이즈가 다르면 맞춤
        if (template && !designCode && (Math.abs(template.width - W) > 1 || Math.abs(template.height - H) > 1)) {
          pages = pages.map(pg => fitPage(pg, template.width, template.height));
          toast('선택한 사이즈에 맞게 자동 조정했어요. 배치를 확인해주세요.');
        }
      } else pages = [];
      while (pages.length < product.sides) pages.push(blankPage());
      pages = pages.slice(0, Math.max(product.sides, 1));
      // 임시저장 복구
      const draft = LS.get('adall_draft');
      if (!designCode && MODE === 'customer' && draft && draft.product === product.code && draft.size === size.label && String(draft.template || '') === String(template?.id || '') && Date.now() - draft.ts < 3 * 86400e3) {
        if (confirm('이전에 편집하던 디자인이 있어요. 이어서 편집할까요?')) pages = draft.pages;
      }
      drawTop();
      await loadPage(0);
      fitZoom();
      showPanel(template || designCode ? 'quick' : 'templates');
      if (MODE === 'template') { $('#doneBtn').textContent = '템플릿으로 저장'; document.title = '템플릿 편집 (관리자)'; }
      if (designCode) $('#saveState').textContent = `디자인코드 ${designCode}`;
    } catch (e) {
      console.error(e); alert(e.message || '편집기를 불러오지 못했습니다.');
    } finally { busy.remove(); }
  }

  function setGeometry() {
    bleed = Number(product.bleed_mm ?? 2); safe = Number(product.safe_mm ?? 3);
    W = (size.w + bleed * 2) * 10; H = (size.h + bleed * 2) * 10;
    trim = { x: bleed * 10, y: bleed * 10, w: size.w * 10, h: size.h * 10 };
    safeBox = { x: trim.x + safe * 10, y: trim.y + safe * 10, w: trim.w - safe * 20, h: trim.h - safe * 20 };
  }
  const blankPage = () => ({ version: '5.3.0', objects: [{ type: 'rect', left: 0, top: 0, width: W, height: H, fill: '#ffffff', strokeWidth: 0, name: 'bg', selectable: false, evented: false }] });

  // 다른 사이즈의 페이지를 현재 사이즈에 맞춤 (비율 유지 + 가운데 정렬, 배경/띠는 가로 꽉 차게)
  function fitPage(pg, ow, oh) {
    const s = Math.min(W / ow, H / oh);
    const ox = (W - ow * s) / 2, oy = (H - oh * s) / 2;
    const objs = pg.objects.map(o => {
      const n = { ...o };
      if (o.name === 'bg') return { ...n, left: 0, top: 0, width: W, height: H, scaleX: 1, scaleY: 1 };
      const full = o.type === 'rect' && (o.width * (o.scaleX || 1)) >= ow * 0.95;
      n.left = ox + o.left * s; n.top = oy + o.top * s;
      n.scaleX = (o.scaleX || 1) * s; n.scaleY = (o.scaleY || 1) * s;
      if (full) { n.left = 0; n.width = W / n.scaleX; }
      return n;
    });
    return { ...pg, objects: objs };
  }

  // ---------- 페이지 ----------
  function drawTop() {
    const ps = $('#productSel');
    ps.innerHTML = PRODUCTS.filter(p => p.editor_enabled && p.sizes.length).map(p => `<option value="${p.code}" ${p.code === product.code ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    ps.onchange = () => {
      if (!confirm('상품을 바꾸면 새 화면에서 시작합니다. 계속할까요?')) { ps.value = product.code; return; }
      location.href = `editor.html?product=${ps.value}${MODE === 'template' ? '&mode=template' : ''}`;
    };
    const ss = $('#sizeSel');
    ss.innerHTML = product.sizes.map(s => `<option ${s.label === size.label ? 'selected' : ''}>${esc(s.label)}</option>`).join('');
    ss.onchange = async () => {
      saveCur();
      const ow = W, oh = H;
      size = product.sizes.find(s => s.label === ss.value);
      setGeometry();
      pages = pages.map(pg => fitPage(pg, ow, oh));
      await loadPage(cur); fitZoom();
      toast('사이즈를 변경했어요. 배치를 확인해주세요.');
    };
    const sd = $('#sides');
    sd.innerHTML = pages.length > 1 ? pages.map((_, i) => `<button data-i="${i}" class="${i === cur ? 'on' : ''}">${['앞면', '뒷면', '3면', '4면'][i]}</button>`).join('') : '';
    $$('#sides button').forEach(b => b.onclick = async () => { if (+b.dataset.i === cur) return; saveCur(); await loadPage(+b.dataset.i); drawTop(); });
  }

  function saveCur() { if (canvas) pages[cur] = canvas.toJSON(PROPS); }

  async function loadPage(i) {
    fixPage(pages[i]);
    await loadFontsFor(pages[i]);
    return new Promise(res => {
      loading = true; cur = i;
      canvas.discardActiveObject();
      canvas.loadFromJSON(pages[i], () => {
        canvas.getObjects().forEach(o => {
          if (o.name === 'bg') o.set({ selectable: false, evented: false, hoverCursor: 'default' });
          if (o.name === 'photo') o.set({ hoverCursor: 'pointer' });
        });
        canvas.renderAll(); loading = false;
        if (!hist[cur]) { hist[cur] = [JSON.stringify(canvas.toJSON(PROPS))]; histPos[cur] = 0; }
        updateUndo(); renderProps(); if (currentPanel === 'quick') showPanel('quick');
        res();
      });
    });
  }

  // ---------- 캔버스 이벤트 ----------
  let pushTimer = null;
  function pushHistory() {
    if (loading) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      const snap = JSON.stringify(canvas.toJSON(PROPS));
      const h = hist[cur]; if (h[histPos[cur]] === snap) return;
      h.splice(histPos[cur] + 1); h.push(snap); if (h.length > 60) h.shift();
      histPos[cur] = h.length - 1; updateUndo(); autosave();
    }, 250);
  }
  function updateUndo() { $('#undo').disabled = !(histPos[cur] > 0); $('#redo').disabled = !(histPos[cur] < (hist[cur]?.length || 1) - 1); }
  function restore(pos) {
    histPos[cur] = pos; loading = true;
    canvas.loadFromJSON(fixPage(JSON.parse(hist[cur][pos])), () => {
      canvas.getObjects().forEach(o => { if (o.name === 'bg') o.set({ selectable: false, evented: false }); });
      canvas.renderAll(); loading = false; updateUndo(); renderProps();
    });
  }
  function autosave() {
    if (MODE !== 'customer') return;
    saveCur();
    LS.set('adall_draft', { product: product.code, size: size.label, template: template?.id || '', pages, ts: Date.now() });
    $('#saveState').textContent = '자동 임시저장됨';
  }

  function bindCanvas() {
    canvas.on('object:modified', pushHistory);
    canvas.on('object:added', pushHistory);
    canvas.on('object:removed', pushHistory);
    canvas.on('text:changed', e => { pushHistory(); if (currentPanel === 'quick') syncQuick(); refreshFont(e.target); });
    canvas.on('selection:created', renderProps);
    canvas.on('selection:updated', renderProps);
    canvas.on('selection:cleared', renderProps);
    canvas.on('mouse:dblclick', e => { if (e.target && isPhotoSlot(e.target)) pickImage(e.target); });
    canvas.on('object:moving', e => {
      const o = e.target, c = o.getCenterPoint(), tol = 8 / zoom;
      const tcx = trim.x + trim.w / 2, tcy = trim.y + trim.h / 2;
      snapX = Math.abs(c.x - tcx) < tol; snapY = Math.abs(c.y - tcy) < tol;
      if (snapX || snapY) o.setPositionByOrigin(new fabric.Point(snapX ? tcx : c.x, snapY ? tcy : c.y), 'center', 'center');
    });
    canvas.on('mouse:up', () => { if (snapX || snapY) { snapX = snapY = false; canvas.requestRenderAll(); } });
    canvas.on('after:render', e => {
      if (exporting || !showGuides) return;
      const ctx = e.ctx || canvas.contextContainer;
      const vt = canvas.viewportTransform;
      ctx.save(); ctx.transform(vt[0], vt[1], vt[2], vt[3], vt[4], vt[5]);
      const lw = 1.5 / zoom;
      const circle = size.shape === 'circle';
      // 재단여유 영역 흐리게
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.rect(0, 0, W, H);
      if (circle) { ctx.moveTo(trim.x + trim.w, trim.y + trim.h / 2); ctx.arc(trim.x + trim.w / 2, trim.y + trim.h / 2, trim.w / 2, 0, Math.PI * 2, true); }
      else { ctx.rect(trim.x + trim.w, trim.y, -trim.w, trim.h); }
      ctx.fill('evenodd');
      ctx.lineWidth = lw; ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.strokeStyle = '#e03131';
      ctx.beginPath();
      if (circle) ctx.arc(trim.x + trim.w / 2, trim.y + trim.h / 2, trim.w / 2, 0, Math.PI * 2); else ctx.rect(trim.x, trim.y, trim.w, trim.h);
      ctx.stroke();
      ctx.strokeStyle = '#1c7ed6';
      ctx.beginPath();
      if (circle) ctx.arc(trim.x + trim.w / 2, trim.y + trim.h / 2, safeBox.w / 2, 0, Math.PI * 2); else ctx.rect(safeBox.x, safeBox.y, safeBox.w, safeBox.h);
      ctx.stroke();
      ctx.setLineDash([]); ctx.strokeStyle = '#d6336c';
      if (snapX) { ctx.beginPath(); ctx.moveTo(trim.x + trim.w / 2, 0); ctx.lineTo(trim.x + trim.w / 2, H); ctx.stroke(); }
      if (snapY) { ctx.beginPath(); ctx.moveTo(0, trim.y + trim.h / 2); ctx.lineTo(W, trim.y + trim.h / 2); ctx.stroke(); }
      ctx.restore();
    });
  }

  // 새로 입력한 글자의 웹폰트를 받은 뒤 다시 그리기
  function refreshFont(o) {
    if (!o || !o.text || !o.fontFamily) return;
    const w = o.fontWeight === 'bold' || Number(o.fontWeight) >= 700 ? '700' : '400';
    document.fonts.load(`${w} 40px "${o.fontFamily}"`, o.text).then(() => { o.dirty = true; if (o.initDimensions) o.initDimensions(); canvas.requestRenderAll(); }).catch(() => { });
  }

  // ---------- 줌 ----------
  function setZoom(z) {
    zoom = Math.max(0.02, Math.min(z, 8));
    canvas.setDimensions({ width: Math.round(W * zoom), height: Math.round(H * zoom) });
    canvas.setZoom(zoom);
    $('#zoomVal').textContent = Math.round(zoom / fitZ() * 100) + '%';
    canvas.requestRenderAll();
  }
  const fitZ = () => { const st = $('#stage'); return Math.min((st.clientWidth - 90) / W, (st.clientHeight - 90) / H); };
  function fitZoom() { setZoom(fitZ()); }
  $('#zoomIn').onclick = () => setZoom(zoom * 1.2);
  $('#zoomOut').onclick = () => setZoom(zoom / 1.2);
  $('#zoomFit').onclick = fitZoom;
  addEventListener('resize', () => canvas && fitZoom());
  $('#guidesBtn').onclick = () => { showGuides = !showGuides; canvas.requestRenderAll(); $('#guidesBtn').style.color = showGuides ? '' : '#adb5bd'; };
  $('#undo').onclick = () => histPos[cur] > 0 && restore(histPos[cur] - 1);
  $('#redo').onclick = () => histPos[cur] < hist[cur].length - 1 && restore(histPos[cur] + 1);

  // ---------- 좌측 패널 ----------
  let currentPanel = 'templates';
  $$('#rail button').forEach(b => b.onclick = () => {
    if (innerWidth <= 760 && currentPanel === b.dataset.p && $('#panel').classList.contains('mobile-open')) { $('#panel').classList.remove('mobile-open'); return; }
    showPanel(b.dataset.p); $('#panel').classList.add('mobile-open');
  });
  function showPanel(name) {
    currentPanel = name;
    $$('#rail button').forEach(b => b.classList.toggle('on', b.dataset.p === name));
    const el = $('#panel');
    if (name === 'templates') panelTemplates(el);
    if (name === 'text') panelText(el);
    if (name === 'photo') panelPhoto(el);
    if (name === 'shape') panelShape(el);
    if (name === 'bg') panelBg(el);
    if (name === 'quick') panelQuick(el);
  }

  async function panelTemplates(el) {
    el.innerHTML = `<h4>${esc(product.name)} 템플릿</h4><input class="input" id="tplQ" placeholder="업종 검색 (예: 치킨, 학원)" style="height:38px"><div class="tpl-list mt16" id="tplList"></div>`;
    const load = async () => {
      const q = $('#tplQ').value.trim();
      const r = await api(`/api/public/templates?product=${product.code}&size=60${q ? '&q=' + encodeURIComponent(q) : ''}`);
      const list = $('#tplList'); if (!list) return;
      list.innerHTML = r.rows.length ? '' : '<p class="muted small">템플릿이 없어요.</p>';
      r.rows.forEach(t => {
        const d = document.createElement('div'); d.className = 'it'; d.title = t.title;
        d.innerHTML = `<img ${t.thumb ? `src="${t.thumb}"` : 'class="skeleton" style="width:80%;aspect-ratio:' + t.width / t.height + '"'}>`;
        if (!t.thumb) queueThumb(t, $('img', d));
        d.onclick = () => applyTemplate(t.id);
        list.appendChild(d);
      });
    };
    let tm; $('#tplQ').oninput = () => { clearTimeout(tm); tm = setTimeout(load, 300); };
    load();
  }
  async function applyTemplate(id) {
    if (!confirm('템플릿을 적용하면 지금 편집 중인 내용이 바뀝니다. 계속할까요?')) return;
    const t = await api(`/api/public/templates/${id}`);
    template = t;
    let np = t.pages.map(p => (Math.abs(t.width - W) > 1 || Math.abs(t.height - H) > 1) ? fitPage(p, t.width, t.height) : p);
    while (np.length < product.sides) np.push(blankPage());
    pages = np.slice(0, product.sides);
    Object.keys(hist).forEach(k => delete hist[k]);
    await loadPage(0); drawTop();
    toast('템플릿을 적용했어요. [문구수정]에서 내용을 바꿔보세요.');
  }

  function panelText(el) {
    el.innerHTML = `<h4>텍스트 추가</h4>
      <button class="add-text" data-k="title" style="font-family:'Black Han Sans';font-size:26px">제목 추가</button>
      <button class="add-text" data-k="sub" style="font-weight:700;font-size:19px">부제목 추가</button>
      <button class="add-text" data-k="body" style="font-size:15px">본문 텍스트 추가</button>
      <button class="add-text" data-k="phone" style="font-family:'Black Han Sans';font-size:22px">☎ 전화번호</button>
      <button class="add-text" data-k="hand" style="font-family:'Nanum Pen Script';font-size:26px">손글씨 문구</button>
      <div class="sub">자주 쓰는 문구</div>
      <div class="chips">${['배달전문', '포장할인', '신규오픈', '리뷰이벤트', '무료견적', '연중무휴', '24시간', '주차가능', '예약환영', '관원모집', '첫달 할인', '감사합니다'].map(t => `<button class="chip" data-t="${t}">${t}</button>`).join('')}</div>
      <div class="sub">기호</div>
      <div class="chips">${['☎', '★', '♥', '✔', '●', '■', '▶', '◆', '※', '♨', '☞', '♬'].map(t => `<button class="chip" data-t="${t}" style="font-size:18px">${t}</button>`).join('')}</div>`;
    $$('.add-text', el).forEach(b => b.onclick = () => addText(b.dataset.k));
    $$('.chip', el).forEach(b => b.onclick = () => addText('word', b.dataset.t));
  }
  function addText(kind, text) {
    const u = Math.min(trim.w, trim.h);
    const cfg = {
      title: ['제목을 입력하세요', u * 0.12, 'Black Han Sans', 'normal'], sub: ['부제목을 입력하세요', u * 0.07, 'Noto Sans KR', 'bold'],
      body: ['본문 내용을 입력하세요', u * 0.05, 'Noto Sans KR', 'normal'], phone: ['010-0000-0000', u * 0.11, 'Black Han Sans', 'normal'],
      hand: ['감사합니다 :)', u * 0.09, 'Nanum Pen Script', 'normal'], word: [text, u * 0.08, 'Noto Sans KR', 'bold']
    }[kind];
    const t = new fabric.Textbox(cfg[0], { left: trim.x + trim.w * 0.1, top: trim.y + trim.h * 0.4, width: trim.w * 0.8, fontSize: Math.round(cfg[1]), fontFamily: cfg[2], fontWeight: cfg[3], fill: '#1f2329', textAlign: 'center', splitByGrapheme: true, name: '텍스트' });
    canvas.add(t); canvas.setActiveObject(t); t.center(); canvas.requestRenderAll();
    if (kind !== 'word') { t.enterEditing(); t.selectAll(); }
  }

  function panelPhoto(el) {
    el.innerHTML = `<h4>사진 · 로고</h4>
      <div class="dropzone" id="imgDrop"><b>사진 / 로고 올리기</b><br><span class="small">클릭하거나 파일을 끌어다 놓으세요<br>JPG, PNG (30MB 이하)</span></div>
      <p class="small muted mt16">· 인쇄 품질을 위해 큰 원본 이미지를 올려주세요.<br>· 템플릿의 <b>회색 사진 영역</b>을 선택한 뒤 올리면 영역에 맞게 들어가요.<br>· 배경이 투명한 로고는 PNG 파일을 사용하세요.</p>
      <div class="sub">내가 올린 이미지</div><div class="tpl-list" id="myImgs"></div>`;
    bindDropzone($('#imgDrop'), $('#imgInput'), files => files[0] && addImageFile(files[0]));
    const mine = SS.get('adall_imgs', []);
    $('#myImgs').innerHTML = mine.map(u => `<div class="it" data-u="${u}"><img src="${u}"></div>`).join('') || '<p class="small muted">아직 없어요.</p>';
    $$('#myImgs .it').forEach(d => d.onclick = () => placeImage(d.dataset.u));
  }
  async function addImageFile(file, target) {
    if (!/^image\//.test(file.type)) return toast('이미지 파일만 올릴 수 있어요.', true);
    const busy = showBusy('이미지를 올리는 중...');
    try {
      const [up] = await uploadFiles([file]);
      const mine = SS.get('adall_imgs', []); mine.unshift(up.url); SS.set('adall_imgs', mine.slice(0, 20));
      await placeImage(up.url, target);
      if (currentPanel === 'photo') panelPhoto($('#panel'));
    } catch (e) { toast(e.message, true); } finally { busy.remove(); }
  }
  const isPhotoSlot = o => o && (o.name === 'photo' || o.name === 'photo-label');
  function placeImage(url, target) {
    target = target || (isPhotoSlot(canvas.getActiveObject()) ? canvas.getActiveObject() : null);
    return new Promise(res => fabric.Image.fromURL(url, img => {
      if (!img) { toast('이미지를 불러오지 못했어요.', true); return res(); }
      img.set({ crossOrigin: 'anonymous', name: '사진' });
      if (target) {
        const slot = target.name === 'photo-label' ? canvas.getObjects().find(o => o.name === 'photo' && o.intersectsWithObject(target)) : target;
        const r = slot.getBoundingRect(true, true);
        const s = Math.max(r.width / img.width, r.height / img.height);
        img.set({ scaleX: s, scaleY: s, left: r.left + (r.width - img.width * s) / 2, top: r.top + (r.height - img.height * s) / 2 });
        img.clipPath = new fabric.Rect({ left: r.left, top: r.top, width: r.width, height: r.height, rx: slot.rx || 0, ry: slot.ry || 0, absolutePositioned: true });
        const idx = canvas.getObjects().indexOf(slot);
        canvas.getObjects().filter(o => o.name === 'photo-label' && o.intersectsWithObject(slot)).forEach(o => canvas.remove(o));
        canvas.remove(slot);
        canvas.insertAt(img, idx);
      } else {
        const s = Math.min(trim.w * 0.6 / img.width, trim.h * 0.6 / img.height);
        img.set({ scaleX: s, scaleY: s });
        canvas.add(img); img.center();
      }
      canvas.setActiveObject(img); canvas.requestRenderAll();
      const dpi = Math.round(254 / img.scaleX);
      if (dpi < 150) toast(`이미지 해상도가 낮아요 (약 ${dpi}dpi). 인쇄 시 흐릿할 수 있어요.`, true);
      res(img);
    }, { crossOrigin: 'anonymous' }));
  }
  function pickImage(target) {
    const inp = $('#imgInput');
    inp.onchange = () => { if (inp.files[0]) addImageFile(inp.files[0], target); inp.value = ''; inp.onchange = null; };
    inp.click();
  }

  function panelShape(el) {
    el.innerHTML = `<h4>도형</h4><div class="shape-grid">
      <button data-s="rect" title="사각형">■</button><button data-s="round" title="둥근 사각형">▢</button><button data-s="circle" title="원">●</button><button data-s="ring" title="원 테두리">○</button>
      <button data-s="tri" title="삼각형">▲</button><button data-s="line" title="선">─</button><button data-s="star" title="별">★</button><button data-s="badge" title="말풍선 배지">💬</button>
      <button data-s="frame" title="테두리">□</button><button data-s="photo" title="사진 영역">🖼</button></div>
      <p class="small muted mt16">도형을 선택하면 오른쪽에서 색상과 테두리를 바꿀 수 있어요.</p>`;
    $$('.shape-grid button', el).forEach(b => b.onclick = () => addShape(b.dataset.s));
  }
  function addShape(k) {
    const u = Math.min(trim.w, trim.h) * 0.3, c = '#ff5a1f';
    let o;
    if (k === 'rect') o = new fabric.Rect({ width: u * 1.4, height: u, fill: c });
    if (k === 'round') o = new fabric.Rect({ width: u * 1.4, height: u, fill: c, rx: u * 0.15, ry: u * 0.15 });
    if (k === 'circle') o = new fabric.Circle({ radius: u / 2, fill: c });
    if (k === 'ring') o = new fabric.Circle({ radius: u / 2, fill: 'transparent', stroke: c, strokeWidth: u * 0.06 });
    if (k === 'tri') o = new fabric.Triangle({ width: u, height: u * 0.9, fill: c });
    if (k === 'line') o = new fabric.Rect({ width: trim.w * 0.6, height: Math.max(4, u * 0.03), fill: '#1f2329' });
    if (k === 'frame') o = new fabric.Rect({ width: safeBox.w, height: safeBox.h, fill: 'transparent', stroke: '#1f2329', strokeWidth: Math.max(5, u * 0.03), left: safeBox.x, top: safeBox.y });
    if (k === 'star') {
      const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? u * 0.22 : u * 0.5, a = Math.PI / 5 * i - Math.PI / 2; pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) }); }
      o = new fabric.Polygon(pts, { fill: '#ffc300' });
    }
    if (k === 'badge') o = new fabric.Path(`M0 0 H${u * 1.4} Q${u * 1.5} 0 ${u * 1.5} ${u * 0.1} V${u * 0.6} Q${u * 1.5} ${u * 0.7} ${u * 1.4} ${u * 0.7} H${u * 0.5} L${u * 0.25} ${u * 0.95} L${u * 0.3} ${u * 0.7} H${u * 0.1} Q0 ${u * 0.7} 0 ${u * 0.6} V${u * 0.1} Q0 0 ${u * 0.1} 0 Z`, { fill: c });
    if (k === 'photo') o = new fabric.Rect({ width: u * 1.6, height: u * 1.2, fill: '#e9ecef', name: 'photo', rx: u * 0.04, ry: u * 0.04 });
    o.name = o.name || '도형';
    canvas.add(o); if (k !== 'frame') o.center(); canvas.setActiveObject(o); canvas.requestRenderAll();
  }

  function panelBg(el) {
    const bg = canvas.getObjects().find(o => o.name === 'bg');
    el.innerHTML = `<h4>배경</h4><div class="sub">배경색</div><div class="row wrapf">${SWATCHES.map(c => `<span class="sw" data-c="${c}" style="background:${c}"></span>`).join('')}<input type="color" id="bgColor" value="${toHex(bg?.fill) || '#ffffff'}"></div>
      <div class="sub">배경 이미지</div><button class="btn block" id="bgImgBtn">배경 사진 올리기</button>
      <button class="btn block mt8" id="bgImgDel">배경 사진 지우기</button>
      <p class="small muted mt16">배경은 재단선 바깥(재단여유)까지 꽉 채워야 인쇄 후 흰 테두리가 생기지 않아요.</p>`;
    const setBg = c => { const b = canvas.getObjects().find(o => o.name === 'bg'); if (b) { b.set('fill', c); canvas.requestRenderAll(); pushHistory(); } };
    $$('.sw', el).forEach(s => s.onclick = () => setBg(s.dataset.c));
    $('#bgColor').oninput = e => setBg(e.target.value);
    $('#bgImgBtn').onclick = () => {
      const inp = $('#bgInput');
      inp.onchange = async () => {
        const f = inp.files[0]; inp.value = ''; if (!f) return;
        const busy = showBusy('배경 이미지를 올리는 중...');
        try {
          const [up] = await uploadFiles([f]);
          fabric.Image.fromURL(up.url, img => {
            const s = Math.max(W / img.width, H / img.height);
            img.set({ scaleX: s, scaleY: s, left: (W - img.width * s) / 2, top: (H - img.height * s) / 2, name: 'bg-image', crossOrigin: 'anonymous' });
            canvas.getObjects().filter(o => o.name === 'bg-image').forEach(o => canvas.remove(o));
            const bgo = canvas.getObjects().find(o => o.name === 'bg');
            canvas.insertAt(img, bgo ? canvas.getObjects().indexOf(bgo) + 1 : 0);
            canvas.requestRenderAll();
          }, { crossOrigin: 'anonymous' });
        } catch (e) { toast(e.message, true); } finally { busy.remove(); }
      };
      inp.click();
    };
    $('#bgImgDel').onclick = () => { canvas.getObjects().filter(o => o.name === 'bg-image').forEach(o => canvas.remove(o)); canvas.requestRenderAll(); };
  }

  // 문구 빠른 수정 (비즈하우스의 '텍스트 편집' 패널)
  function panelQuick(el) {
    const texts = canvas.getObjects().filter(o => o.type === 'textbox' || o.type === 'i-text' || o.type === 'text');
    const photos = canvas.getObjects().filter(o => o.name === 'photo');
    el.innerHTML = `<h4>문구 빠른 수정</h4><p class="small muted" style="margin-top:-6px">내용을 바로 고치면 디자인에 반영돼요.</p>
      ${photos.length ? `<button class="btn primary block" id="qPhoto">사진 영역에 사진 넣기 (${photos.length})</button>` : ''}
      <div class="qedit mt16">${texts.map((t, i) => `<div class="q"><label>${esc(t.name && !/^텍스트$/.test(t.name) ? t.name : '텍스트 ' + (i + 1))}</label><textarea data-i="${i}" rows="${Math.min(4, (t.text.match(/\n/g) || []).length + 1)}">${esc(t.text)}</textarea></div>`).join('')}</div>`;
    $$('.qedit textarea', el).forEach(ta => {
      const t = texts[+ta.dataset.i];
      ta.oninput = () => { t.set('text', ta.value); canvas.requestRenderAll(); pushHistory(); refreshFont(t); };
      ta.onfocus = () => { canvas.setActiveObject(t); canvas.requestRenderAll(); };
    });
    if (photos.length) $('#qPhoto').onclick = () => pickImage(photos[0]);
  }
  function syncQuick() {
    const texts = canvas.getObjects().filter(o => o.type === 'textbox' || o.type === 'i-text');
    $$('.qedit textarea').forEach(ta => { const t = texts[+ta.dataset.i]; if (t && document.activeElement !== ta) ta.value = t.text; });
  }

  // ---------- 우측 속성 패널 ----------
  const toHex = c => {
    if (!c || typeof c !== 'string' || c === 'transparent') return '';
    if (c.startsWith('#')) return c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c.slice(0, 7);
    try { return '#' + new fabric.Color(c).toHex(); } catch { return ''; }
  };
  const ptOf = fs => Math.round(fs * 0.1 / 0.3528 * 10) / 10;
  const fsOf = pt => pt * 0.3528 / 0.1;

  function colorRow(label, val, onSet, allowNone = false) {
    const id = 'c' + Math.random().toString(36).slice(2, 7);
    setTimeout(() => {
      const box = document.getElementById(id); if (!box) return;
      $$('.sw', box).forEach(s => s.onclick = () => onSet(s.dataset.c));
      $('input[type=color]', box).oninput = e => onSet(e.target.value);
      const n = $('.none', box); if (n) n.onclick = () => onSet('transparent');
    });
    const sw = [...new Set([...usedColors(), ...SWATCHES])].slice(0, 16);
    return `<div class="prow" id="${id}"><label>${label}</label>${sw.map(c => `<span class="sw" data-c="${c}" style="background:${c}"></span>`).join('')}
      <input type="color" value="${toHex(val) || '#000000'}">${allowNone ? '<button class="tog none" title="없음">없음</button>' : ''}</div>`;
  }
  function usedColors() {
    const s = new Set();
    canvas.getObjects().forEach(o => { [o.fill, o.stroke].forEach(c => { const h = toHex(c); if (h) s.add(h); }); });
    return [...s].slice(0, 8);
  }

  function renderProps() {
    const el = $('#props'); if (!el || !canvas) return;
    const o = canvas.getActiveObject();
    if (!o) {
      el.innerHTML = `<h4>${esc(product.name)}</h4>
        <div class="small muted">사이즈 ${esc(size.label)} · 재단여유 ${bleed}mm<br>${pages.length > 1 ? '양면 인쇄' : '단면 인쇄'}</div>
        <div class="card mt16" style="padding:16px;font-size:13.5px;line-height:1.7">
          <b>편집 팁</b><br>· 글자를 <b>더블클릭</b>하면 바로 고칠 수 있어요.<br>· 회색 <b>사진 영역</b>을 더블클릭하면 사진을 넣을 수 있어요.<br>
          · <span style="color:#e03131">빨간 점선</span>이 잘리는 위치예요.<br>· 중요한 글자는 <span style="color:#1c7ed6">파란 점선</span> 안쪽에 두세요.<br>· Ctrl+Z 실행취소, Delete 삭제, 방향키로 미세 이동</div>
        <button class="btn block mt16" id="toQuick">문구 빠른 수정 열기</button>`;
      $('#toQuick').onclick = () => showPanel('quick');
      return;
    }
    const multi = o.type === 'activeSelection';
    const isText = ['textbox', 'i-text', 'text'].includes(o.type);
    const isImg = o.type === 'image';
    let h = `<h4>${multi ? `${o.getObjects().length}개 선택됨` : isText ? '텍스트' : isImg ? '이미지' : isPhotoSlot(o) ? '사진 영역' : '도형'}<button class="tog" id="pClose" title="선택 해제">✕</button></h4>`;
    if (isPhotoSlot(o)) h += `<button class="btn primary block" id="pPhoto">사진 넣기</button><div class="mt16"></div>`;
    if (isText) {
      h += `<div class="prow"><label>글꼴</label><select class="input" id="pFont">${EDITOR_FONTS.map(f => `<option ${o.fontFamily === f ? 'selected' : ''} style="font-family:'${f}'">${f}</option>`).join('')}</select></div>
        <div class="prow"><label>크기 (pt)</label><input class="input" type="number" step="0.5" id="pSize" value="${ptOf(o.fontSize * (o.scaleY || 1))}" style="width:90px">
          <button class="tog" id="pSm">−</button><button class="tog" id="pLg">+</button></div>
        <div class="prow"><label>스타일 · 정렬</label>
          <button class="tog ${o.fontWeight === 'bold' || o.fontWeight >= 700 ? 'on' : ''}" id="pB"><b>B</b></button>
          <button class="tog ${o.fontStyle === 'italic' ? 'on' : ''}" id="pI"><i>I</i></button>
          <button class="tog ${o.underline ? 'on' : ''}" id="pU"><u>U</u></button>
          ${['left', 'center', 'right'].map(a => `<button class="tog ${o.textAlign === a ? 'on' : ''}" data-al="${a}">${{ left: '왼', center: '가운', right: '오른' }[a]}</button>`).join('')}</div>
        ${colorRow('글자색', o.fill, c => setP('fill', c))}
        <div class="prow"><label>줄간격 ${o.lineHeight?.toFixed(2)}</label><input type="range" min="0.7" max="2.5" step="0.05" value="${o.lineHeight}" id="pLh"></div>
        <div class="prow"><label>자간 ${o.charSpacing}</label><input type="range" min="-200" max="800" step="10" value="${o.charSpacing}" id="pCs"></div>
        ${colorRow('외곽선', o.stroke, c => { setP('stroke', c === 'transparent' ? null : c); if (c !== 'transparent' && !o.strokeWidth) setP('strokeWidth', Math.max(2, o.fontSize * 0.04)); if (c !== 'transparent') o.set('paintFirst', 'stroke'); }, true)}
        <div class="prow"><label>외곽선 두께</label><input type="range" min="0" max="${Math.round(o.fontSize * 0.2)}" step="1" value="${o.strokeWidth || 0}" id="pSw"></div>
        <div class="prow"><label>그림자</label><button class="tog ${o.shadow ? 'on' : ''}" id="pSh">${o.shadow ? '켜짐' : '꺼짐'}</button></div>`;
    } else if (!multi && !isImg) {
      h += colorRow('채우기', o.fill, c => setP('fill', c), true);
      h += colorRow('테두리', o.stroke, c => { setP('stroke', c === 'transparent' ? null : c); if (c !== 'transparent' && !o.strokeWidth) setP('strokeWidth', 10); }, true);
      h += `<div class="prow"><label>테두리 두께</label><input type="range" min="0" max="100" value="${o.strokeWidth || 0}" id="pSw"></div>`;
      if (o.type === 'rect') h += `<div class="prow"><label>모서리 둥글게</label><input type="range" min="0" max="${Math.round(Math.min(o.width, o.height) / 2)}" value="${o.rx || 0}" id="pRx"></div>`;
    } else if (isImg) {
      const dpi = Math.round(254 / (o.scaleX || 1));
      h += `<div class="prow small"><span class="badge ${dpi < 150 ? '' : 'brand'}" style="${dpi < 150 ? 'background:#fff0f0;color:#e03131' : ''}">인쇄 해상도 약 ${dpi}dpi ${dpi < 150 ? '(낮음)' : dpi < 250 ? '(보통)' : '(좋음)'}</span></div>
        <div class="prow"><button class="btn sm" id="pReplace">사진 바꾸기</button>${o.clipPath ? '<button class="btn sm" id="pUnclip">틀에서 꺼내기</button>' : ''}<button class="btn sm" id="pFlip">좌우반전</button></div>`;
    }
    h += `<div class="prow"><label>투명도 ${Math.round((o.opacity ?? 1) * 100)}%</label><input type="range" min="0.05" max="1" step="0.05" value="${o.opacity ?? 1}" id="pOp"></div>
      <div class="prow"><label>정렬 (재단영역 기준)</label>
        <button class="tog" data-ag="l" title="왼쪽">⇤</button><button class="tog" data-ag="cx" title="가로 가운데">↔</button><button class="tog" data-ag="r" title="오른쪽">⇥</button>
        <button class="tog" data-ag="t" title="위">⤒</button><button class="tog" data-ag="cy" title="세로 가운데">↕</button><button class="tog" data-ag="b" title="아래">⤓</button></div>
      <div class="prow"><label>순서</label><button class="tog" id="pFront">맨 앞</button><button class="tog" id="pFwd">앞으로</button><button class="tog" id="pBwd">뒤로</button><button class="tog" id="pBack">맨 뒤</button></div>
      <div class="prow mt16"><button class="btn sm" id="pDup">복제</button><button class="btn sm" id="pLock">${o.lockMovementX ? '잠금 해제' : '잠금'}</button><button class="btn sm bad" id="pDel">삭제</button></div>`;
    el.innerHTML = h;
    const on = (id, ev, fn) => { const x = $('#' + id); if (x) x[ev] = fn; };
    on('pClose', 'onclick', () => { canvas.discardActiveObject(); canvas.requestRenderAll(); });
    on('pPhoto', 'onclick', () => pickImage(o));
    on('pFont', 'onchange', async e => { await document.fonts.load(`40px "${e.target.value}"`, o.text || '가'); setP('fontFamily', e.target.value); refreshFont(o); });
    on('pSize', 'onchange', e => { setP('fontSize', fsOf(Number(e.target.value)) / (o.scaleY || 1)); });
    on('pSm', 'onclick', () => { setP('fontSize', o.fontSize * 0.92); renderProps(); });
    on('pLg', 'onclick', () => { setP('fontSize', o.fontSize * 1.08); renderProps(); });
    on('pB', 'onclick', () => { setP('fontWeight', o.fontWeight === 'bold' ? 'normal' : 'bold'); renderProps(); });
    on('pI', 'onclick', () => { setP('fontStyle', o.fontStyle === 'italic' ? 'normal' : 'italic'); renderProps(); });
    on('pU', 'onclick', () => { setP('underline', !o.underline); renderProps(); });
    $$('[data-al]', el).forEach(b => b.onclick = () => { setP('textAlign', b.dataset.al); renderProps(); });
    on('pLh', 'oninput', e => setP('lineHeight', Number(e.target.value)));
    on('pCs', 'oninput', e => setP('charSpacing', Number(e.target.value)));
    on('pSw', 'oninput', e => { setP('strokeWidth', Number(e.target.value)); if (isText) o.set('paintFirst', 'stroke'); });
    on('pRx', 'oninput', e => { setP('rx', Number(e.target.value)); setP('ry', Number(e.target.value)); });
    on('pSh', 'onclick', () => { setP('shadow', o.shadow ? null : new fabric.Shadow({ color: 'rgba(0,0,0,0.35)', blur: o.fontSize * 0.15, offsetX: o.fontSize * 0.05, offsetY: o.fontSize * 0.05 })); renderProps(); });
    on('pOp', 'oninput', e => setP('opacity', Number(e.target.value)));
    on('pReplace', 'onclick', () => {
      const inp = $('#imgInput');
      inp.onchange = async () => {
        const f = inp.files[0]; inp.value = ''; if (!f) return;
        const [up] = await uploadFiles([f]);
        o.setSrc(up.url, () => { canvas.requestRenderAll(); pushHistory(); renderProps(); }, { crossOrigin: 'anonymous' });
      };
      inp.click();
    });
    on('pUnclip', 'onclick', () => { o.clipPath = null; o.dirty = true; canvas.requestRenderAll(); pushHistory(); renderProps(); });
    on('pFlip', 'onclick', () => setP('flipX', !o.flipX));
    $$('[data-ag]', el).forEach(b => b.onclick = () => alignObj(o, b.dataset.ag));
    on('pFront', 'onclick', () => { o.bringToFront(); pushHistory(); });
    on('pFwd', 'onclick', () => { o.bringForward(); pushHistory(); });
    on('pBwd', 'onclick', () => { const objs = canvas.getObjects(); if (objs.indexOf(o) > 1 || objs[0].name !== 'bg') o.sendBackwards(); pushHistory(); });
    on('pBack', 'onclick', () => { o.sendToBack(); const bg = canvas.getObjects().find(x => x.name === 'bg'); if (bg) bg.sendToBack(); pushHistory(); });
    on('pDup', 'onclick', duplicate);
    on('pLock', 'onclick', () => { const l = !o.lockMovementX; o.set({ lockMovementX: l, lockMovementY: l, lockScalingX: l, lockScalingY: l, lockRotation: l, hasControls: !l }); canvas.requestRenderAll(); renderProps(); });
    on('pDel', 'onclick', removeActive);
    if (innerWidth <= 1100) $('#props').classList.add('mobile-open');
  }
  function setP(k, v) {
    const o = canvas.getActiveObject(); if (!o) return;
    if (o.type === 'activeSelection') o.getObjects().forEach(x => x.set(k, v)); else o.set(k, v);
    if (o.isEditing && o.setSelectionStyles && ['fill', 'fontWeight', 'fontStyle', 'underline'].includes(k)) {
      // 편집 중에는 전체 텍스트에 적용
      o.setSelectionStyles({ [k]: v }, 0, o.text.length);
    }
    o.dirty = true; canvas.requestRenderAll(); pushHistory();
  }
  function alignObj(o, how) {
    const r = o.getBoundingRect(true, true);
    const dx = { l: trim.x + safe * 10 - r.left, r: trim.x + trim.w - safe * 10 - (r.left + r.width), cx: trim.x + trim.w / 2 - (r.left + r.width / 2) }[how] || 0;
    const dy = { t: trim.y + safe * 10 - r.top, b: trim.y + trim.h - safe * 10 - (r.top + r.height), cy: trim.y + trim.h / 2 - (r.top + r.height / 2) }[how] || 0;
    o.set({ left: o.left + dx, top: o.top + dy }); o.setCoords(); canvas.requestRenderAll(); pushHistory();
  }
  function duplicate() {
    const o = canvas.getActiveObject(); if (!o) return;
    o.clone(c => {
      canvas.discardActiveObject();
      c.set({ left: c.left + 40, top: c.top + 40, evented: true });
      if (c.type === 'activeSelection') { c.canvas = canvas; c.forEachObject(x => canvas.add(x)); c.setCoords(); } else canvas.add(c);
      canvas.setActiveObject(c); canvas.requestRenderAll();
    }, PROPS);
  }
  function removeActive() {
    const o = canvas.getActiveObject(); if (!o) return;
    if (o.type === 'activeSelection') o.getObjects().forEach(x => canvas.remove(x)); else canvas.remove(o);
    canvas.discardActiveObject(); canvas.requestRenderAll();
  }

  // ---------- 키보드 ----------
  addEventListener('keydown', e => {
    if (!canvas) return;
    const a = canvas.getActiveObject();
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) || a?.isEditing;
    if (typing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? $('#redo').click() : $('#undo').click(); }
    else if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); $('#redo').click(); }
    else if (ctrl && e.key.toLowerCase() === 'c' && a) { a.clone(c => clipboard = c, PROPS); }
    else if (ctrl && e.key.toLowerCase() === 'v' && clipboard) { clipboard.clone(c => { c.set({ left: c.left + 40, top: c.top + 40 }); canvas.add(c); canvas.setActiveObject(c); clipboard.set({ left: c.left, top: c.top }); }, PROPS); }
    else if (ctrl && e.key.toLowerCase() === 'd' && a) { e.preventDefault(); duplicate(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && a) { e.preventDefault(); removeActive(); }
    else if (a && e.key.startsWith('Arrow')) {
      e.preventDefault(); const step = e.shiftKey ? 100 : 10;
      if (e.key === 'ArrowLeft') a.left -= step; if (e.key === 'ArrowRight') a.left += step;
      if (e.key === 'ArrowUp') a.top -= step; if (e.key === 'ArrowDown') a.top += step;
      a.setCoords(); canvas.requestRenderAll(); pushHistory();
    }
  });
  addEventListener('beforeunload', e => { if (dirtySinceSave && MODE === 'customer') { e.preventDefault(); e.returnValue = ''; } });
  let dirtySinceSave = false;
  setTimeout(() => canvas && canvas.on('object:modified', () => dirtySinceSave = true), 1500);

  // ---------- 출력 (미리보기 / 인쇄용 PDF) ----------
  function exportDpi() {
    const maxMm = Math.max(W, H) / 10;
    return Math.min(300, Math.floor(7000 / (maxMm / 25.4)));
  }
  async function renderPageData(i, { maxPx, dpi, format = 'jpeg', quality = 0.92 }) {
    const scale = dpi ? dpi / 254 : Math.min(maxPx / W, maxPx / H);
    const el = document.createElement('canvas');
    const sc = new fabric.StaticCanvas(el, { width: Math.round(W * scale), height: Math.round(H * scale), enableRetinaScaling: false, renderOnAddRemove: false });
    await loadFontsFor(fixPage(pages[i]));
    await new Promise(res => sc.loadFromJSON(pages[i], res));
    sc.setZoom(scale); sc.renderAll();
    const url = sc.toDataURL({ format, quality });
    sc.dispose();
    return url;
  }
  async function buildPdf() {
    const dpi = exportDpi();
    const wmm = W / 10, hmm = H / 10, orient = wmm > hmm ? 'l' : 'p';
    const doc = new jspdf.jsPDF({ orientation: orient, unit: 'mm', format: [wmm, hmm], compress: true });
    for (let i = 0; i < pages.length; i++) {
      if (i > 0) doc.addPage([wmm, hmm], orient);
      const img = await renderPageData(i, { dpi, format: 'jpeg', quality: 0.95 });
      doc.addImage(img, 'JPEG', 0, 0, wmm, hmm, undefined, 'FAST');
    }
    doc.setProperties({ title: `${product.name} ${size.label}`, subject: `재단사이즈 ${size.w}x${size.h}mm / 재단여유 ${bleed}mm / ${dpi}dpi`, creator: '애드올 스튜디오' });
    return 'data:application/pdf;base64,' + doc.output('datauristring').split(',')[1];
  }

  // 인쇄 전 점검
  function preflight() {
    const warns = [];
    const sideName = i => pages.length > 1 ? `[${['앞면', '뒷면'][i]}] ` : '';
    const origTexts = {};
    if (template) template.pages.forEach((pg, i) => pg.objects.forEach(o => { if (o.type === 'textbox' && ['전화번호', '상호명', '연락처', '이름'].includes(o.name)) origTexts[`${i}:${o.text}`] = o.name; }));
    pages.forEach((pg, i) => {
      pg.objects.forEach(o => {
        const sx = o.scaleX || 1, sy = o.scaleY || 1;
        const w = (o.width || 0) * sx, h = (o.height || 0) * sy;
        if (o.type === 'textbox' && o.text.trim() && !o.angle) {
          // 줄간격 여백(글자 아래 빈 공간)은 빼고 판단
          const pad = (o.fontSize || 0) * sy * 0.3;
          if (o.left < safeBox.x - 5 || o.top < safeBox.y - 5 || o.left + w > safeBox.x + safeBox.w + 5 || o.top + h - pad > safeBox.y + safeBox.h + 5) {
            warns.push(`${sideName(i)}"${o.text.slice(0, 14)}" 글자가 안전선 가까이 또는 밖에 있어요.`);
          }
          if (origTexts[`${i}:${o.text}`]) warns.push(`${sideName(i)}${origTexts[`${i}:${o.text}`]}이(가) 템플릿 예시 그대로예요: "${o.text.split('\n')[0].slice(0, 20)}"`);
        }
        if (o.type === 'image') { const dpi = Math.round(254 / sx); if (dpi < 150) warns.push(`${sideName(i)}이미지 해상도가 낮아요 (약 ${dpi}dpi).`); }
        if (o.name === 'photo') warns.push(`${sideName(i)}빈 사진 영역이 있어요. 사진을 넣거나 지워주세요. (회색 그대로 인쇄됩니다)`);
      });
    });
    return [...new Set(warns)].slice(0, 12);
  }

  $('#previewBtn').onclick = async () => {
    saveCur();
    const imgs = await Promise.all(pages.map((_, i) => renderPageData(i, { maxPx: 900 })));
    modal('미리보기', `<div class="preview-row">${imgs.map((u, i) => `<div class="center"><img src="${u}" style="${size.shape === 'circle' ? 'border-radius:50%' : ''}"><div class="small muted mt8">${pages.length > 1 ? ['앞면', '뒷면'][i] : ''}</div></div>`).join('')}</div>
      <p class="small muted center mt16">재단여유(바깥 ${bleed}mm)는 인쇄 후 잘려나가요.</p>`, { size: 'lg' });
  };

  $('#helpBtn').onclick = () => modal('편집기 사용 방법', `<ol style="line-height:1.9;padding-left:18px">
      <li>왼쪽 <b>템플릿</b>에서 마음에 드는 디자인을 고르세요.</li>
      <li><b>문구수정</b> 메뉴에서 상호, 전화번호, 메뉴를 한 번에 바꿀 수 있어요.</li>
      <li>회색 <b>사진 영역</b>을 더블클릭하면 가게 사진을 넣을 수 있어요.</li>
      <li>글자나 도형을 클릭하면 오른쪽에서 글꼴, 색상, 크기를 바꿀 수 있어요.</li>
      <li>양면 상품은 위쪽 <b>앞면/뒷면</b> 버튼으로 전환하세요.</li>
      <li>다 만들면 <b>편집 완료 · 주문하기</b>를 누르세요. 인쇄용 파일이 자동으로 만들어져요.</li></ol>
      <p class="muted small">편집이 어려우시면 <a href="request.html" style="color:var(--brand);font-weight:700">디자이너에게 맡기기</a>를 이용하세요. 고객센터 ${esc(site.phone)}</p>`);

  $('#doneBtn').onclick = async () => {
    saveCur();
    canvas.discardActiveObject(); canvas.requestRenderAll();
    if (MODE === 'template') return saveAsTemplate();
    const warns = preflight();
    const imgs = await Promise.all(pages.map((_, i) => renderPageData(i, { maxPx: 700 })));
    const m = modal('인쇄 전 최종 확인', `
      <div class="preview-row">${imgs.map(u => `<img src="${u}" style="max-height:220px;${size.shape === 'circle' ? 'border-radius:50%' : ''}">`).join('')}</div>
      <div class="mt16 small"><b>${esc(product.name)}</b> · ${esc(size.label)} · ${pages.length > 1 ? '양면' : '단면'}</div>
      ${warns.length ? `<div class="card mt16" style="background:#fff8e6;border-color:#ffe08a;padding:14px 16px"><b>확인해주세요</b><ul class="warn-list small" style="margin:8px 0 0;padding-left:18px">${warns.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : '<div class="card mt16" style="background:#ebfbee;border-color:#b2f2bb;padding:14px 16px">자동 점검 결과 문제가 발견되지 않았어요.</div>'}
      <label class="row mt16 small" style="align-items:flex-start"><input type="checkbox" id="agreeChk" style="margin-top:4px"><span>오탈자, 전화번호, 가격을 모두 확인했습니다. 인쇄물은 화면과 색상이 약간 다를 수 있으며, 직접 편집한 디자인의 오탈자는 재제작 대상이 아님을 확인합니다.</span></label>`,
      { foot: '<button class="btn" id="mBack">계속 편집</button><button class="btn primary" id="mSave">디자인 저장하고 주문하기</button>' });
    $('#mBack', m.el).onclick = m.close;
    $('#mSave', m.el).onclick = async () => {
      if (!$('#agreeChk', m.el).checked) return toast('확인 항목에 체크해주세요.', true);
      m.close();
      await saveDesign();
    };
  };

  async function saveDesign() {
    const busy = showBusy('인쇄용 파일을 만들고 있어요... (최대 1분)');
    try {
      const previews = await Promise.all(pages.map((_, i) => renderPageData(i, { maxPx: 1400, quality: 0.88 })));
      const print_pdf = await buildPdf();
      const r = await api('/api/public/designs', { method: 'POST', body: { code: designCode || undefined, edit_token: editToken || undefined, product_code: product.code, size_label: size.label, template_id: template?.id || null, pages, width: W, height: H, previews, print_pdf } });
      designCode = r.code; editToken = r.edit_token; dirtySinceSave = false;
      LS.del('adall_draft');
      const mine = LS.get('adall_designs', []).filter(d => d.code !== r.code);
      mine.unshift({ code: r.code, token: r.edit_token, product: product.name, size: size.label, preview: r.previews[0], ts: Date.now() });
      LS.set('adall_designs', mine.slice(0, 30));
      try { history.replaceState(null, '', `editor.html?design=${r.code}&token=${r.edit_token}`); } catch { }
      $('#saveState').textContent = `디자인코드 ${r.code} 저장됨`;
      busy.remove();
      afterSave(r);
    } catch (e) { busy.remove(); toast(e.message || '저장에 실패했어요.', true); }
  }

  function safeReturnUrl() {
    const ret = P.get('return'); if (!ret) return '';
    try {
      const u = new URL(ret);
      const shopHost = site.shop_url ? new URL(site.shop_url).host : '';
      if (/^https?:$/.test(u.protocol) && (u.host === shopHost || /\.cafe24\.com$|\.cafe24shop\.com$/.test(u.host))) return u.toString();
    } catch { }
    return '';
  }

  function afterSave(r) {
    const ret = safeReturnUrl();
    if (ret) {
      const u = new URL(ret); u.searchParams.set('adall_design', r.code);
      location.href = u.toString(); return;
    }
    // 카페24 연결: 이 사이즈의 기본(가장 적은 수량) 카페24 상품. 수량·옵션을 고르려면 주문서 화면에서 선택
    const sizeRow = (product.price_table || []).filter(t => t.size === size.label && !t.quote).sort((a, b) => a.qty - b.qty)[0];
    const cafeNo = String(sizeRow?.c24 || '').trim();
    const shopLink = site.shop_url && cafeNo ? `${site.shop_url.replace(/\/$/, '')}/product/detail.html?product_no=${cafeNo}&adall_design=${r.code}` : '';
    const editLink = `${location.href.replace(/[^/]*$/, '')}editor.html?design=${r.code}&token=${r.edit_token}`;
    const m = modal('디자인이 저장되었어요', `
      <div class="center"><img src="${r.previews[0]}" style="max-height:200px;margin:0 auto 14px;box-shadow:var(--shadow2)">
      <div class="muted small">디자인코드</div><div style="font-size:30px;font-weight:900;letter-spacing:2px;color:var(--brand)">${r.code}</div>
      <p class="small muted">주문 시 이 코드로 디자인이 자동 연결되어 바로 제작에 들어갑니다.</p></div>
      <div class="mt16" style="display:flex;flex-direction:column;gap:8px">
        ${shopLink ? `<a class="btn primary lg block" href="${shopLink}">쇼핑몰에서 바로 결제 (${esc(size.label)} ${Number(sizeRow.qty).toLocaleString()}${qtyUnit(product, sizeRow.qty)} · ${won(sizeRow.price)})</a>` : ''}
        <a class="btn ${shopLink ? '' : 'primary lg'} block" href="order.html?design=${r.code}&token=${r.edit_token}&product=${product.code}&size=${encodeURIComponent(size.label)}">다른 수량·옵션으로 주문하기 (카드/무통장)</a>
        <button class="btn block" id="copyEdit">나중에 이어서 편집할 링크 복사</button>
        <a class="btn ghost block" href="${r.print_file}" target="_blank">인쇄용 PDF 확인</a>
      </div>`);
    $('#copyEdit', m.el).onclick = async () => { await navigator.clipboard.writeText(editLink).catch(() => prompt('아래 링크를 복사하세요', editLink)); toast('편집 링크를 복사했어요.'); };
  }

  async function saveAsTemplate() {
    const tid = P.get('tid') || (template?.id && P.get('mode') === 'template' ? template.id : '');
    const m = modal('템플릿으로 저장', `
      <div class="field"><label>템플릿 제목</label><input class="input" id="tTitle" value="${esc(template?.title || '')}"></div>
      <div class="grid2"><div class="field"><label>업종</label><input class="input" id="tInd" value="${esc(template?.industry || '')}" placeholder="예: 치킨"></div>
      <div class="field"><label>검색 키워드 (쉼표 구분)</label><input class="input" id="tKw" value="${esc(template?.keywords || '')}"></div></div>
      ${tid ? `<label class="row small"><input type="checkbox" id="tNew"> 기존 템플릿(#${tid})을 수정하지 않고 새로 저장</label>` : ''}`,
      { foot: '<button class="btn primary" id="tSave">저장</button>' });
    $('#tSave', m.el).onclick = async () => {
      const title = $('#tTitle', m.el).value.trim(); if (!title) return toast('제목을 입력하세요.', true);
      const thumb = await renderPageData(0, { maxPx: 440, quality: 0.86 });
      const asNew = $('#tNew', m.el)?.checked;
      try {
        const r = await api('/api/admin/templates', { method: 'POST', body: { id: asNew ? undefined : (tid || undefined), title, industry: $('#tInd', m.el).value.trim(), keywords: $('#tKw', m.el).value.trim(), product_code: product.code, size_label: size.label, pages, width: W, height: H, thumb } });
        m.close(); toast(`템플릿이 저장되었어요 (#${r.id})`);
        try { history.replaceState(null, '', `editor.html?mode=template&tid=${r.id}`); } catch { }
      } catch (e) { toast(e.message.includes('로그인') ? '관리자 로그인이 필요해요. /admin 에서 로그인 후 다시 시도하세요.' : e.message, true); }
    };
  }

  function showBusy(msg) {
    const d = document.createElement('div'); d.className = 'busy';
    d.innerHTML = `<div class="spinner"></div><div>${esc(msg)}</div>`;
    document.body.appendChild(d); return d;
  }

  init();
})();
