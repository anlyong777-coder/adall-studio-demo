/* 아일육몰 파트너 추적 v1.0 (2026-12-09)
 * 1) 어느 페이지든 주소에 ?pt=코드 가 붙어 들어오면 코드를 30일간 저장 (마지막 클릭 기준)
 * 2) 주문서 작성 화면의 "추천 파트너 코드" 추가항목에 저장된 코드를 자동 입력
 * 정산은 주문 엑셀(파트너정산용 양식)의 "주문서추가항목01_추천 파트너 코드" 열로 계산
 */
(function () {
    var KEY = 'rgmom_pt';
    var DAYS = 30;
    var PARAMS = ['pt', 'partner'];
    var FIELD_LABEL = '추천 파트너';

    function valid(c) { return typeof c === 'string' && /^[A-Za-z0-9_-]{2,30}$/.test(c); }

    function getParam() {
        var q = location.search || '';
        for (var i = 0; i < PARAMS.length; i++) {
            var m = q.match(new RegExp('[?&]' + PARAMS[i] + '=([^&#]*)'));
            if (m) { try { return decodeURIComponent(m[1]).replace(/\s/g, ''); } catch (e) { return m[1]; } }
        }
        return null;
    }

    function save(c) {
        try { localStorage.setItem(KEY, JSON.stringify({ c: c, t: new Date().getTime() })); } catch (e) {}
        document.cookie = KEY + '=' + encodeURIComponent(c) + ';path=/;max-age=' + (DAYS * 86400) + ';SameSite=Lax';
    }

    function load() {
        try {
            var o = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (o && valid(o.c) && new Date().getTime() - o.t < DAYS * 86400000) { return o.c; }
        } catch (e) {}
        var m = document.cookie.match(new RegExp('(?:^|; )' + KEY + '=([^;]*)'));
        if (m) { var c = decodeURIComponent(m[1]); if (valid(c)) { return c; } }
        return null;
    }

    function clear() {
        try { localStorage.removeItem(KEY); } catch (e) {}
        document.cookie = KEY + '=;path=/;max-age=0';
    }

    var p = getParam();
    if (p && valid(p)) { save(p); }

    function findFields() {
        var out = [];
        var ths = document.getElementsByTagName('th');
        for (var i = 0; i < ths.length; i++) {
            if ((ths[i].textContent || '').indexOf(FIELD_LABEL) > -1) {
                var row = ths[i].parentNode;
                var inp = row && row.querySelector('input[type="text"], input:not([type]), textarea');
                if (inp) { out.push(inp); }
            }
        }
        return out;
    }

    function fire(el, type) {
        try { var ev = document.createEvent('HTMLEvents'); ev.initEvent(type, true, false); el.dispatchEvent(ev); } catch (e) {}
    }

    function fill() {
        var c = load();
        if (!c) { return true; }
        var fs = findFields();
        if (!fs.length) { return false; }
        for (var i = 0; i < fs.length; i++) {
            if (!fs[i].value) { fs[i].value = c; fire(fs[i], 'input'); fire(fs[i], 'change'); }
        }
        return true;
    }

    if (/\/order\/orderform/.test(location.pathname)) {
        var n = 0;
        var timer = setInterval(function () { if (fill() || ++n > 60) { clearInterval(timer); } }, 250);
    }

    window.RGMOM_PARTNER = { version: '1.0', code: load, clear: clear, fill: fill };
})();
