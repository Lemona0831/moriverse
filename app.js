(() => {
  'use strict';

  // 모리버스 세계관 사이트.
  // 모든 페이지는 "블록"을 위에서 아래로 쌓아 만든다. 편집자는 블록을 넣고, 빼고, 복제하고, 끌어서 옮긴다.
  // 저장 형식: { v: 3, meta: { title, theme }, home: { blocks }, pages: [{ id, title, lead, blocks }] }

  const CFG = window.MORIVERSE_CONFIG || {};
  const URL_BASE = (CFG.supabaseUrl || '').replace(/\/+$/, '');
  const API_KEY = CFG.supabaseKey || '';
  const ONLINE = !!(URL_BASE && API_KEY);
  const STORE = 'moriverse.world.v2';
  const SESSION = 'moriverse.session';
  const LAYOUTS = [['list', '목록'], ['sequence', '순서'], ['cards', '틀']];
  const COLS = [['', '자동'], ['1', '1개'], ['2', '2개'], ['3', '3개'], ['4', '4개']];
  const CE = (() => {
    const d = document.createElement('div');
    d.setAttribute('contenteditable', 'plaintext-only');
    return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';
  })();

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ── 블록 종류 ─────────────────────────────
  // full: 화면 폭을 다 쓰는 블록. 나머지(흐름 블록)는 앞의 '구역' 안에 들어간다.
  const BLOCKS = {
    band:      { name: '구역', desc: '소제목과 요약이 왼쪽에 붙는 큰 구역. 상단 메뉴의 소제목이 됩니다', make: () => ({ title: '', sub: '', lead: '', tone: 'light' }) },
    text:      { name: '글', desc: '문단, 목록, 인용을 자유롭게 쓰는 글 상자', make: () => ({ html: '' }) },
    heading:   { name: '제목', desc: '구역 안에서 쓰는 작은 제목 한 줄', make: () => ({ text: '', level: 2 }) },
    items:     { name: '항목 묶음', desc: '이름과 설명이 있는 항목들. 목록, 순서, 틀 배치', make: () => ({ layout: 'list', cols: '', items: [blankItem()] }) },
    image:     { name: '그림', desc: '그림 한 장과 설명', make: () => ({ src: '', caption: '', size: 'wide' }) },
    quote:     { name: '인용', desc: '눈에 띄게 보여 줄 문장이나 대사', make: () => ({ html: '', cite: '' }) },
    divider:   { name: '구분선', desc: '내용 사이를 나누는 선', make: () => ({}) },
    cast:      { name: '인물 모음', desc: '인물 목록과 프로필. 초상과 정보 줄을 넣을 수 있습니다', full: true, make: () => ({ groups: [{ id: uid(), title: '', items: [blankChar()] }] }) },
    structure: { name: '구조도', desc: '위에서 아래로 단계와 칸을 잇는 세계 구조 그림', full: true, make: () => ({ title: '', lead: '', tiers: [blankTier()] }) },
    relation:  { name: '관계도', desc: '인물을 자유롭게 배치하고 서로에게 가진 감정을 화살표로 잇는 그림', full: true, make: () => blankRelation() },
    hero:      { name: '큰 제목 화면', desc: '첫 화면처럼 큰 제목과 그림이 있는 머리 부분', full: true, make: () => ({ title: '', latin: '', tagline: '', note: '', image: '' }) },
    index:     { name: '차례', desc: '모든 메뉴와 소제목을 자동으로 보여 주는 차례', full: true, make: () => ({ title: '' }) }
  };
  const ORDER = ['band', 'text', 'heading', 'items', 'image', 'quote', 'divider', 'cast', 'structure', 'relation', 'hero', 'index'];
  function blankRelation() {
    const n = [[500, 130], [290, 470], [710, 470]].map(([x, y]) => ({ id: uid(), name: '', sub: '', symbol: '', color: '#5546A3', image: '', x, y }));
    return { title: '관계도', lead: '', detail: 'show', nodes: n,
      edges: [{ id: uid(), from: n[0].id, to: n[1].id, label: '' }, { id: uid(), from: n[1].id, to: n[0].id, label: '' }] };
  }
  function blankItem() { return { title: '', sub: '', body: '', mark: false }; }
  function blankChar() { return { title: '', sub: '', epithet: '', affiliation: '', quote: '', body: '', facts: [], image: '', mark: false }; }
  function blankTier() { return { title: '', sub: '', flow: '', link: '', mark: false, dashed: false, nodes: [] }; }
  const makeBlock = type => ({ id: uid(), type, ...BLOCKS[type].make() });

  // ── 예전 형식(v2)을 블록으로 옮긴다 ─────────────
  function migrate(w) {
    if (!w || typeof w !== 'object') return null;
    if (w.v === 3 && w.meta && w.home && Array.isArray(w.pages)) return w;
    if (!w.meta || !Array.isArray(w.pages)) return null;
    const m = w.meta;
    const home = {
      blocks: [
        { id: uid(), type: 'hero', title: m.title || '', latin: m.latin || '', tagline: m.tagline || '', note: m.gate || '', image: m.heroImage || '' },
        { id: uid(), type: 'structure', title: m.structureTitle ?? '세계의 구조', lead: m.structureLead ?? '', tiers: Array.isArray(m.structure) ? m.structure : [] },
        { id: uid(), type: 'index', title: '' }
      ]
    };
    const pages = w.pages.map(p => {
      const secs = p.sections || [];
      const blocks = p.kind === 'cast'
        ? [{ id: uid(), type: 'cast', groups: secs.map(s => ({ id: s.id || uid(), title: s.title || '', items: s.items || [] })) }]
        : secs.flatMap(s => {
          const out = [{ id: s.id || uid(), type: 'band', title: s.title || '', sub: s.sub || '', lead: s.lead || '', tone: s.tone || 'light' }];
          if (s.body) out.push({ id: uid(), type: 'text', html: s.body });
          if (s.items?.length) out.push({ id: uid(), type: 'items', layout: s.layout || 'list', cols: s.cols || '', items: s.items });
          return out;
        });
      return { id: p.id || uid(), title: p.title || '', lead: p.lead || '', blocks };
    });
    return { v: 3, meta: { title: m.title || '', theme: {} }, home, pages };
  }
  const SEED = migrate(window.MORIVERSE_SEED);

  let world = clone(SEED);
  let editing = false;
  let dirty = false;
  let route = { pi: -1, sid: '' };
  const ui = { pick: {} };
  const undoStack = [];

  // ── 온라인 저장소 (Supabase) ────────────────
  const api = {
    session: (() => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; } })(),
    setSession(s) {
      this.session = s && s.access_token
        ? { access_token: s.access_token, refresh_token: s.refresh_token, email: s.user?.email || this.session?.email || '',
            expires_at: Date.now() + ((s.expires_in || 3600) - 60) * 1000 }
        : null;
      if (this.session) localStorage.setItem(SESSION, JSON.stringify(this.session));
      else localStorage.removeItem(SESSION);
    },
    async token(grant, body) {
      const r = await fetch(`${URL_BASE}/auth/v1/token?grant_type=${grant}`, {
        method: 'POST', headers: { apikey: API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error_code || j.code || 'auth');
      this.setSession(j);
    },
    signIn(email, password) { return this.token('password', { email, password }); },
    // 가입. 메일 확인이 켜져 있으면 세션 없이 돌아오고, 메일의 링크를 눌러야 로그인된다
    async signUp(email, password, nickname) {
      const back = encodeURIComponent(location.origin + location.pathname);
      const r = await fetch(`${URL_BASE}/auth/v1/signup?redirect_to=${back}`, {
        method: 'POST', headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, data: { nickname } })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error_code || j.code || String(r.status));
      if (j.access_token) { this.setSession(j); return 'in'; }
      return 'confirm';
    },
    async rpc(name, body = {}) {
      const h = await this.authHeaders();
      const r = await fetch(`${URL_BASE}/rest/v1/rpc/${name}`, {
        method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (r.status === 401) throw new Error('auth');
      const t = await r.text();
      if (!r.ok) { let m = 'rpc'; try { m = JSON.parse(t).message || m; } catch { /* 그대로 */ } throw new Error(m); }
      return t ? JSON.parse(t) : null;
    },
    async signOut() { // 이 브라우저의 로그인만 끊는다. 실패해도 이 브라우저에서는 로그아웃된다
      const s = this.session;
      this.setSession(null);
      if (!s) return;
      try {
        await fetch(`${URL_BASE}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: API_KEY, Authorization: `Bearer ${s.access_token}` } });
      } catch { /* 연결이 끊겨 있어도 괜찮다 */ }
    },
    async ready() { // 로그인이 살아 있는지 확인하고, 만료됐으면 갱신한다
      if (!this.session) return false;
      if (Date.now() < this.session.expires_at) return true;
      try { await this.token('refresh_token', { refresh_token: this.session.refresh_token }); return true; }
      catch { this.setSession(null); return false; }
    },
    async authHeaders() {
      if (!await this.ready()) throw new Error('auth');
      return { apikey: API_KEY, Authorization: `Bearer ${this.session.access_token}` };
    },
    async load() {
      const r = await fetch(`${URL_BASE}/rest/v1/world?id=eq.1&select=data`, { headers: { apikey: API_KEY } });
      if (!r.ok) throw new Error('load');
      const rows = await r.json();
      return rows[0] ? rows[0].data : null;
    },
    async save(data) {
      const h = await this.authHeaders();
      const r = await fetch(`${URL_BASE}/rest/v1/world?id=eq.1`, {
        method: 'PATCH',
        headers: { ...h, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ data, updated_at: new Date().toISOString() })
      });
      if (r.status === 401 || r.status === 403) throw new Error('auth');
      if (!r.ok) throw new Error('save');
      if (!(await r.json()).length) throw new Error('denied');
    },
    async upload(blob) {
      const h = await this.authHeaders();
      const path = `${Date.now()}-${uid()}.webp`;
      const r = await fetch(`${URL_BASE}/storage/v1/object/images/${path}`, {
        method: 'POST', headers: { ...h, 'Content-Type': blob.type || 'image/webp' }, body: blob
      });
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'auth' : 'upload');
      return `${URL_BASE}/storage/v1/object/public/images/${path}`;
    }
  };

  // ── 내 정보 (닉네임과 등급) ────────────────
  // role: member 회원, admin 관리자, owner 주인. 수정은 관리자와 주인만 할 수 있다.
  let me = null;
  const ROLE_NAME = { member: '회원', admin: '관리자', owner: '주인' };
  const canEdit = () => !ONLINE || (!!me && (me.role === 'admin' || me.role === 'owner'));
  async function refreshMe(quiet = true) {
    if (!ONLINE) return;
    if (!api.session) { me = null; syncBar(); return; }
    const was = me?.role;
    try {
      const rows = await api.rpc('my_profile');
      me = rows?.[0] || { nickname: '', role: 'member' };
    } catch (e) {
      if (e.message === 'auth') { api.setSession(null); me = null; }
      syncBar();
      return;
    }
    if (!quiet && was && was !== me.role) {
      if (canEdit()) toast('관리자 권한을 받았어요. 오른쪽 위 수정 버튼으로 고칠 수 있어요');
      else {
        toast('관리자 권한이 해제되었어요');
        if (editing) { editing = false; render(); }
      }
    }
    syncBar();
  }
  // 권한이 바뀌면 곧바로 반영되도록 화면에 돌아올 때와 30초마다 다시 확인한다
  addEventListener('focus', () => refreshMe(false));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshMe(false); });
  setInterval(() => { if (!document.hidden && api.session) refreshMe(false); }, 30000);

  // 가입 확인 메일의 링크를 누르고 돌아오면 주소에 로그인 정보가 붙어 있다
  function takeAuthFromUrl() {
    const h = location.hash.replace(/^#/, '');
    if (!/(^|&)(access_token|error)=/.test(h)) return '';
    const q = new URLSearchParams(h);
    history.replaceState(null, '', location.pathname + '#/');
    if (q.get('access_token')) {
      api.setSession({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') || 3600 });
      return q.get('type') === 'signup' ? '가입이 끝났어요. 환영해요!' : '로그인했어요';
    }
    return q.get('error_code') === 'otp_expired'
      ? '확인 링크가 만료되었어요. 로그인 창에서 다시 가입하거나 로그인해 주세요'
      : '확인 링크를 처리하지 못했어요. 다시 시도해 주세요';
  }

  // ── 불러오기와 저장 ────────────────────────
  function cached() {
    try { return migrate(JSON.parse(localStorage.getItem(STORE))); } catch { return null; }
  }
  async function boot() {
    const authMsg = takeAuthFromUrl();
    world = cached() || clone(SEED);
    if (ONLINE) {
      try {
        const w = migrate(await api.load());
        if (w) { world = w; try { localStorage.setItem(STORE, JSON.stringify(w)); } catch { /* 캐시는 없어도 된다 */ } }
      } catch { toast('서버에서 내용을 불러오지 못해 마지막으로 본 내용을 보여 줍니다. 인터넷 연결을 확인해 주세요'); }
    }
    document.body.classList.add('intro');
    setTimeout(() => document.body.classList.remove('intro'), 1500);
    go();
    await refreshMe();
    if (authMsg) toast(authMsg);
  }
  async function saveWorld() {
    const b = $('#save-btn');
    b.disabled = true; b.textContent = '저장하는 중';
    try {
      if (ONLINE) await api.save(world);
      try { localStorage.setItem(STORE, JSON.stringify(world)); }
      catch (e) { if (!ONLINE) throw new Error('quota'); }
      dirty = false;
      toast(ONLINE ? '저장했습니다. 사이트를 보는 모든 사람에게 반영됩니다' : '저장했습니다');
    } catch (e) {
      if (e.message === 'auth') openLogin('로그인이 만료되었습니다. 다시 로그인한 뒤 저장해 주세요');
      else if (e.message === 'denied') toast('이 계정에는 저장 권한이 없어요. 관리자 권한이 해제되었는지 확인해 주세요');
      else if (e.message === 'quota') toast('브라우저 저장 공간이 가득 찼습니다. 그림을 줄이거나 파일로 내보내 백업해 주세요');
      else toast('저장하지 못했습니다. 인터넷 연결을 확인하고 다시 저장해 주세요');
    }
    b.textContent = '저장';
    syncBar();
  }
  function touch() { dirty = true; syncBar(); }
  function syncBar() {
    const st = $('#save-state');
    st.textContent = dirty ? '저장하지 않은 변경이 있습니다' : '모든 변경이 저장되었습니다';
    st.classList.toggle('dirty', dirty);
    $('#save-btn').disabled = !dirty;
    $('#undo-btn').disabled = !undoStack.length;
    const signedIn = ONLINE && !!api.session;
    $$('[data-act="logout"]').forEach(b => {
      b.hidden = !signedIn;
      b.title = signedIn && api.session.email ? `${api.session.email} 로그아웃` : '';
    });
    $('.bar-login').hidden = !ONLINE || signedIn;
    const meBtn = $('.bar-me');
    meBtn.hidden = !signedIn || !me;
    if (me) { meBtn.textContent = me.nickname || '회원'; meBtn.title = `${ROLE_NAME[me.role] || ''} · 닉네임 바꾸기`; }
    $('.bar-members').hidden = !(signedIn && me?.role === 'owner');
    $('.edit-toggle').hidden = editing || !canEdit();
  }
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

  function mutate(fn, focusPath) {
    undoStack.push(JSON.stringify(world));
    if (undoStack.length > 40) undoStack.shift();
    fn();
    touch();
    render();
    if (focusPath) $(`[data-bind="${focusPath}"]`)?.focus();
  }
  const getPath = path => path.split('.').reduce((o, k) => o?.[k], world);
  function setPath(path, value) {
    const keys = path.split('.');
    let o = world;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
  }

  // ── 주소 ──────────────────────────────────
  // #/메뉴id/구역id(또는 인물 묶음 id)
  function parseRoute() {
    const [pid, sid] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    return { pi: world.pages.findIndex(p => p.id === pid), sid: sid || '' };
  }
  function go() {
    route = parseRoute();
    const page = world.pages[route.pi];
    let castTarget = null;
    if (page && route.sid) { // 인물 묶음으로 가는 주소면 그 묶음의 첫 인물을 고른다
      page.blocks.forEach(b => {
        if (b.type !== 'cast') return;
        const gi = b.groups.findIndex(g => g.id === route.sid);
        if (gi >= 0 && b.groups[gi].items.length) { ui.pick[b.id] = { gi, ii: 0 }; castTarget = b.id; }
      });
    }
    render(false);
    const target = route.sid && (document.getElementById(`b-${route.sid}`) || (castTarget && document.getElementById(`b-${castTarget}`)));
    if (target) target.scrollIntoView();
    else scrollTo(0, 0);
    $('.bar').classList.remove('open');
    $('.menu-toggle').setAttribute('aria-expanded', 'false');
  }
  addEventListener('hashchange', go);

  // ── 서식 있는 글 ──────────────────────────
  // 서식이 들어간 칸은 HTML 문자열로 저장한다. 허용한 태그와 스타일만 남기고 나머지는 걷어낸다.
  // 이 사이트에 직접 들어 있는 글꼴. 나머지는 구글 폰트에서 필요할 때만 불러온다.
  const FONTS = [['Pak Yong Jun', '박용준체'], ['PyeongChang Peace', '평창평화체'], ['DungGeunMo', '둥근모꼴']];
  const GENERIC = /^(inherit|initial|unset|serif|sans-serif|monospace|cursive|fantasy|system-ui|__none)$/i;
  const fontName = v => String(v || '').split(',')[0].trim().replace(/^["']|["']$/g, '');
  const SIZES = { 'x-small': .75, small: .875, medium: 1, large: 1.25, 'x-large': 1.5, 'xx-large': 2, 'xxx-large': 2.5, '-webkit-xxx-large': 2.5 };
  const KEEP = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'SPAN', 'DIV', 'P', 'UL', 'OL', 'LI', 'FONT', 'H3', 'H4', 'BLOCKQUOTE', 'A']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'SVG', 'MATH', 'IMG', 'VIDEO', 'AUDIO', 'LINK', 'META', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'FORM', 'NOSCRIPT']);
  const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\))$/i;
  const SAFE_HREF = /^(https?:\/\/|mailto:|#\/)/i;
  const isRich = v => /<\/?(b|strong|i|em|u|s|strike|span|br|div|p|ul|ol|li|font|h3|h4|blockquote|a)\b/i.test(String(v ?? ''));
  function keepStyle(st) {
    const out = [];
    const fam = fontName(st.fontFamily); // 글꼴 이름은 영문, 숫자, 띄어쓰기만 허용
    if (/^[A-Za-z0-9 ]{2,60}$/.test(fam) && !GENERIC.test(fam)) out.push(`font-family: "${fam}"`);
    const fs = st.fontSize;
    if (SIZES[fs]) out.push(`font-size: ${SIZES[fs]}em`);
    else if (/^(0?\.\d+|[12](\.\d+)?)em$/.test(fs)) out.push(`font-size: ${fs}`);
    if (st.fontWeight === 'bold' || +st.fontWeight >= 600) out.push('font-weight: 700');
    if (st.fontStyle === 'italic') out.push('font-style: italic');
    const deco = `${st.textDecorationLine || ''} ${st.textDecoration || ''}`;
    const lines = ['underline', 'line-through'].filter(d => deco.includes(d));
    if (lines.length) out.push(`text-decoration: ${lines.join(' ')}`);
    if (COLOR.test(st.color)) out.push(`color: ${st.color}`);
    if (COLOR.test(st.backgroundColor) && !/,\s*0\s*\)$/.test(st.backgroundColor)) out.push(`background-color: ${st.backgroundColor}`);
    if (/^(left|center|right|justify)$/.test(st.textAlign)) out.push(`text-align: ${st.textAlign}`);
    return out.join('; ');
  }
  function clean(html) {
    const tpl = document.createElement('template'); // template 안은 실행되지 않는다
    tpl.innerHTML = String(html ?? '');
    (function walk(node) {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) return;
        if (n.nodeType !== 1 || DROP.has(n.tagName)) { n.remove(); return; }
        walk(n);
        if (!KEEP.has(n.tagName)) { n.replaceWith(...n.childNodes); return; }
        let el = n;
        if (n.tagName === 'FONT') {
          el = document.createElement('span');
          if (n.getAttribute('face')) el.style.fontFamily = n.getAttribute('face');
          if (n.getAttribute('color')) el.style.color = n.getAttribute('color');
          el.append(...n.childNodes);
          n.replaceWith(el);
        }
        const href = el.tagName === 'A' ? (el.getAttribute('href') || '').trim() : '';
        const st = el.hasAttribute('style') ? keepStyle(el.style) : '';
        [...el.attributes].forEach(a => el.removeAttribute(a.name));
        if (st) el.setAttribute('style', st);
        if (el.tagName === 'A') {
          if (!SAFE_HREF.test(href)) { el.replaceWith(...el.childNodes); return; }
          el.setAttribute('href', href);
          if (/^https?:/i.test(href)) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
        } else if (el.tagName === 'SPAN' && !st) el.replaceWith(...el.childNodes);
      });
    })(tpl.content);
    return tpl.innerHTML.replace(/(<br>)+$/, '');
  }
  const txt = v => { if (!isRich(v)) return String(v ?? ''); const t = document.createElement('template'); t.innerHTML = clean(v); return t.content.textContent; };

  // ── 그리기 도우미 ──────────────────────────
  const paras = text => String(text).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  // plain: 메뉴, 목록, 주소에도 쓰이는 이름이라 서식 없이 쓰는 칸
  function ed(path, value, { tag = 'p', cls = '', ph = '', multi = false, plain = false } = {}) {
    if (!editing) {
      if (!value) return '';
      if (!plain && isRich(value)) return `<${multi ? 'div' : tag} class="${cls} rich">${clean(value)}</${multi ? 'div' : tag}>`;
      return multi ? `<div class="${cls}">${paras(value)}</div>` : `<${tag} class="${cls}">${esc(value)}</${tag}>`;
    }
    const t = multi ? 'div' : tag;
    const inner = plain ? esc(value) : isRich(value) ? clean(value) : esc(value).replace(/\n/g, '<br>');
    return `<${t} class="${cls}${plain ? '' : ' rich'}" contenteditable="${plain ? CE : 'true'}" spellcheck="false" data-bind="${path}" data-ph="${esc(ph)}"${multi ? ' data-multi' : ''}${plain ? '' : ' data-rich'}>${inner}</${t}>`;
  }
  const btn = (label, act, data = '', cls = '') => `<button type="button" class="ui-btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
  const check = (path, on, label) => `<label class="ui-check"><input type="checkbox" data-check="${path}"${on ? ' checked' : ''}>${label}</label>`;
  const markBox = (path, on) => check(path, on, '엘레이마에 속함');
  const upload = (label, target, max = 1100) => `<label class="ui-btn">${label}<input type="file" accept="image/*" data-upload="${target}" data-max="${max}" hidden></label>`;
  const opts = (list, cur) => list.map(([v, n]) => `<option value="${v}"${String(v) === String(cur ?? '') ? ' selected' : ''}>${n}</option>`).join('');
  const sel = (label, path, list, cur) => `<label>${label} <select data-sel="${path}">${opts(list, cur)}</select></label>`;
  // 끌어서 옮기기: data-drag 는 담긴 배열 경로, data-di 는 순서, data-dg 는 서로 오갈 수 있는 묶음
  const dragAttr = (path, i, group, self = false) => editing
    ? ` data-drag="${path}" data-di="${i}" data-dg="${group}"${self ? ' data-drag-self' : ''}` : '';
  const dropAttr = (path, group) => editing ? ` data-drop="${path}" data-dg="${group}"` : '';
  const grip = what => `<button type="button" class="grip" data-grip title="끌어서 ${what} 순서 바꾸기"
      aria-label="${what} 옮기기. 끌거나 화살표 키로 옮깁니다"><span aria-hidden="true">⠿</span></button>`;
  const arrDel = (path, i, label = '삭제') => btn(label, 'arr-del', `data-path="${path}" data-i="${i}"`, 'danger');
  const bands = page => (page?.blocks || []).filter(b => b.type === 'band' && b.title);
  const subLinks = page => bands(page).map(b => `<a href="#/${page.id}/${b.id}">${esc(b.title)}</a>`).join('');

  function linkSelect(path, cur) {
    const o = ['<option value="">연결 없음</option>'];
    const opt = (v, label) => o.push(`<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${esc(label)}</option>`);
    world.pages.forEach(p => {
      opt(p.id, p.title || '제목 없음');
      bands(p).forEach(b => opt(`${p.id}/${b.id}`, `${p.title} > ${b.title}`));
      p.blocks.filter(b => b.type === 'cast').forEach(b => b.groups.filter(g => g.title).forEach(g => opt(`${p.id}/${g.id}`, `${p.title} > ${g.title}`)));
    });
    return `<label>누르면 이동 <select data-sel="${path}">${o.join('')}</select></label>`;
  }
  function linked(path, value, link, o) {
    if (editing || !link || !value) return ed(path, value, o);
    return `<${o.tag} class="${o.cls}"><a href="#/${esc(link)}">${esc(value)}</a></${o.tag}>`;
  }

  // ── 블록: 큰 제목 화면 ──────────────────────
  const GATE = `<svg class="gate" viewBox="0 0 400 520" aria-hidden="true">
      <circle cx="200" cy="250" r="196" fill="none" stroke="currentColor" stroke-opacity=".16"/>
      <path d="M92 470V210a108 108 0 0 1 216 0v260Z" fill="none" stroke="currentColor" stroke-opacity=".4"/>
      <path d="M106 470V210a94 94 0 0 1 188 0v260Z" fill="currentColor"/>
      <path d="M200 116v354" stroke="var(--paper)" stroke-opacity=".28"/>
      <path d="M200 176l9 37 37 9-37 9-9 37-9-37-37-9 37-9Z" fill="var(--paper)"/>
      <path d="M60 470h280M80 484h240" stroke="currentColor" stroke-opacity=".4" fill="none"/>
    </svg>`;
  function blockHero(b, bp) {
    const visual = b.image ? `<img src="${esc(b.image)}" alt="">` : GATE;
    const tools = editing ? `<div class="hero-tools">${upload(b.image ? '그림 바꾸기' : '그림 올리기', `${bp}.image`, 2000)}${b.image ? btn('그림 지우기', 'image-clear', `data-path="${bp}.image"`) : ''}</div>` : '';
    return `<section class="hero">
      <div class="hero-text">
        ${ed(`${bp}.title`, b.title, { tag: 'h1', cls: 'hero-title', ph: '큰 제목' })}
        ${ed(`${bp}.latin`, b.latin, { tag: 'span', cls: 'hero-latin', ph: '원어 표기' })}
        ${ed(`${bp}.tagline`, b.tagline, { cls: 'hero-tagline', ph: '이 이야기가 향하는 곳' })}
        ${ed(`${bp}.note`, b.note, { cls: 'hero-gate-note', ph: '짧은 덧붙임' })}
      </div>
      <div class="hero-visual">${visual}${tools}</div>
    </section>`;
  }

  // ── 블록: 구조도 ───────────────────────────
  function blockStructure(b, bp) {
    const tiers = b.tiers || [];
    const html = tiers.map((t, ti) => {
      const p = `${bp}.tiers.${ti}`;
      const nodes = (t.nodes || []).map((n, ni) => {
        const np = `${p}.nodes.${ni}`;
        return `<li class="node${n.mark ? ' marked' : ''}"${dragAttr(`${p}.nodes`, ni, 'node')}>
          ${editing ? grip('칸') : ''}
          ${linked(`${np}.title`, n.title, n.link, { tag: 'h4', cls: 'node-title', ph: '이름', plain: true })}
          ${ed(`${np}.sub`, n.sub, { cls: 'node-sub', ph: '한 줄 설명' })}
          ${editing ? `<div class="tools item-tools hover-tools">${linkSelect(`${np}.link`, n.link)}${markBox(`${np}.mark`, n.mark)}${arrDel(`${p}.nodes`, ni)}</div>` : ''}
        </li>`;
      }).join('');
      const tools = editing ? `<div class="tools item-tools">
          ${grip('단계')}
          ${linkSelect(`${p}.link`, t.link)}
          ${markBox(`${p}.mark`, t.mark)}
          ${check(`${p}.dashed`, t.dashed, '정체 불명 (점선)')}
          ${btn('칸 추가', 'arr-add', `data-path="${p}.nodes" data-kind="node"`)}
          <span class="spacer"></span>
          ${arrDel(`${bp}.tiers`, ti, '단계 삭제')}
        </div>` : '';
      const flow = ti < tiers.length - 1
        ? `<div class="tier-flow">${ed(`${p}.flow`, t.flow, { cls: 'tier-flow-label', ph: '아래 단계와의 관계' })}</div>` : '';
      return `<li class="tier${t.mark ? ' marked' : ''}${t.dashed ? ' dashed' : ''}"${dragAttr(`${bp}.tiers`, ti, 'tier')}>
        <div class="tier-box">
          <div class="tier-head">
            ${linked(`${p}.title`, t.title, t.link, { tag: 'h3', cls: 'tier-title', ph: '단계 이름', plain: true })}
            ${ed(`${p}.sub`, t.sub, { cls: 'tier-sub', ph: '한두 문장 설명' })}
          </div>
          ${nodes || editing ? `<ul class="tier-nodes"${dropAttr(`${p}.nodes`, 'node')}>${nodes}</ul>` : ''}
          ${tools}
        </div>
        ${flow}
      </li>`;
    }).join('');
    return `<section class="structure">
      <header class="structure-head">
        ${ed(`${bp}.title`, b.title, { tag: 'h2', cls: 'sec-title', ph: '구조도 제목' })}
        ${ed(`${bp}.lead`, b.lead, { cls: 'sec-lead', ph: '구조도 읽는 법' })}
      </header>
      <ol class="tiers">${html}</ol>
      ${editing ? `<button type="button" class="add-btn" data-act="arr-add" data-path="${bp}.tiers" data-kind="tier">단계 추가</button>` : ''}
    </section>`;
  }

  // ── 블록: 관계도 ───────────────────────────
  // 인물(nodes)은 1000×640 판 위의 좌표에 놓이고, 관계(edges)는 A가 B에게 가진 감정을 화살표로 잇는다.
  const REL_W = 1000, REL_H = 640, REL_R = 74;
  const relColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#5546A3';
  const relNum = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
  // 화살표 하나의 모양을 계산한다
  function relGeo(b, e) {
    const byId = Object.fromEntries((b.nodes || []).map(n => [n.id, n]));
    const A = byId[e.from], B = byId[e.to];
    if (!A || !B || A === B) return null;
    const ax = relNum(A.x, 0, REL_W, 500), ay = relNum(A.y, 0, REL_H, 320);
    const bx = relNum(B.x, 0, REL_W, 500), by = relNum(B.y, 0, REL_H, 320);
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    if (len < REL_R * 2 + 10) return null;
    const nx = -dy / len, ny = dx / len;
    const off = (b.edges || []).some(f => f.from === e.to && f.to === e.from) ? 34 : 0;
    const cx = (ax + bx) / 2 + nx * off * 2, cy = (ay + by) / 2 + ny * off * 2;
    const at = t => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * cx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * cy + t * t * by];
    return { A, ax, ay, bx, by, cx, cy, nx, ny, off, at, mid: at(0.5) };
  }
  // 보는 사람이 고른 인물. 처음에는 첫 인물을 고른 상태로 보여 준다. null 이면 전체 선만 보인다
  const relFocus = b => {
    const nodes = b.nodes || [], cur = ui.relFocus?.[b.id];
    if (cur === null) return null;
    return nodes.some(n => n.id === cur) ? cur : nodes[0]?.id ?? null;
  };
  function relLines(b) {
    const edges = b.edges || [];
    const fid = editing ? null : relFocus(b);
    const shown = e => editing || (fid && (e.from === fid || e.to === fid));
    const f = n => n.toFixed(1);
    const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    // 감정 글 자리: 손으로 옮긴 글은 그 자리에 두고, 나머지는 곡선을 따라 자리를 바꿔 가며 겹치지 않는 곳을 찾는다
    const boxes = (b.nodes || []).map(n => ({ x: relNum(n.x, 0, REL_W, 500), y: relNum(n.y, 0, REL_H, 320), w: 120, h: 120 }));
    const hit = (p, q) => Math.max(0, Math.min(p.x + p.w / 2, q.x + q.w / 2) - Math.max(p.x - p.w / 2, q.x - q.w / 2))
      * Math.max(0, Math.min(p.y + p.h / 2, q.y + q.h / 2) - Math.max(p.y - p.h / 2, q.y - q.h / 2));
    const items = edges.map((e, ei) => {
      const g = relGeo(b, e);
      if (!g) return null;
      const lines = shown(e) ? String(e.label || '').split(/(?<=,)\s+|\n/).map(s => s.trim()).filter(Boolean) : [];
      return { e, ei, g, lines, w: Math.max(0, ...lines.map(s => s.length)) * 18 + 10, h: lines.length * 22 + 4 };
    });
    const manual = it => it && it.lines.length && Number.isFinite(+it.e.lx) && Number.isFinite(+it.e.ly);
    items.forEach(it => { if (manual(it)) { it.x = it.g.mid[0] + +it.e.lx; it.y = it.g.mid[1] + +it.e.ly; boxes.push(it); } });
    items.forEach(it => {
      if (!it || !it.lines.length || manual(it)) return;
      const { g } = it;
      const base = g.off ? 14 + Math.abs(g.nx) * 24 : 0;
      let best = null;
      search: for (const t of g.off ? [0.38, 0.3, 0.46, 0.24, 0.54, 0.62, 0.7] : [0.5, 0.4, 0.6, 0.32, 0.68])
        for (const push of g.off ? [base, base + 20] : [0, 22, -22]) {
          const [px, py] = g.at(t);
          const c = { x: px + g.nx * push, y: py + g.ny * push, w: it.w, h: it.h };
          const cost = boxes.reduce((s, o) => s + hit(c, o), 0);
          if (!best || cost < best.cost) best = { ...c, cost };
          if (!cost) break search;
        }
      it.x = best.x; it.y = best.y;
      boxes.push(it);
    });
    return items.map(it => {
      if (!it) return '';
      const { g, e, ei, lines } = it;
      const [ux, uy] = unit(g.cx - g.ax, g.cy - g.ay), [vx, vy] = unit(g.bx - g.cx, g.by - g.cy);
      const sx = g.ax + ux * REL_R, sy = g.ay + uy * REL_R, ex = g.bx - vx * (REL_R + 2), ey = g.by - vy * (REL_R + 2);
      const col = relColor(g.A.color);
      const head = [[ex, ey], [ex - vx * 15 + vy * 6, ey - vy * 15 - vx * 6], [ex - vx * 15 - vy * 6, ey - vy * 15 + vx * 6]].map(p => p.map(f).join(',')).join(' ');
      const label = lines.length ? `<text class="rel-label" x="${f(it.x)}" y="${f(it.y)}" fill="${col}"${editing ? ` data-edge="${ei}"` : ''}>${lines.map((s, i) =>
        `<tspan x="${f(it.x)}" dy="${i ? '1.15em' : `${(0.35 - (lines.length - 1) * 0.575).toFixed(3)}em`}">${esc(s)}</tspan>`).join('')}</text>` : '';
      const cls = fid ? (e.from === fid ? ' on out' : e.to === fid ? ' on in' : ' off') : '';
      return `<g class="rel-edge${cls}"><path d="M${f(sx)} ${f(sy)} Q${f(g.cx)} ${f(g.cy)} ${f(ex)} ${f(ey)}" stroke="${col}"/><polygon points="${head}" fill="${col}"/>${label}</g>`;
    }).join('');
  }
  const getBlockById = id => [world.home, ...world.pages].flatMap(p => p.blocks || []).find(x => x.id === id);
  const relSvg = b => `<svg class="rel-lines" viewBox="0 0 ${REL_W} ${REL_H}" aria-hidden="true">${relLines(b)}</svg>`;
  function relSym(n, cls = 'rel-sym') {
    if (n.image) return `<img class="${cls} rel-img" src="${esc(n.image)}" alt="">`;
    return n.symbol ? `<span class="${cls}" style="color:${relColor(n.color)}">${esc(n.symbol)}</span>` : '';
  }
  function blockRelation(b, bp) {
    const nodes = b.nodes || [], edges = b.edges || [];
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    const fid = editing ? null : relFocus(b);
    const pick = n => editing ? '' : ` data-act="rel-focus" data-bid="${esc(b.id)}" data-nid="${esc(n.id)}" role="button" tabindex="0" aria-pressed="${n.id === fid}"`;
    const nodeHtml = nodes.map((n, ni) => {
      const x = relNum(n.x, 0, REL_W, 500), y = relNum(n.y, 0, REL_H, 320);
      return `<div class="rel-node${n.id === fid ? ' sel' : ''}"${pick(n)} style="left:${(x / REL_W * 100).toFixed(2)}%;top:${(y / REL_H * 100).toFixed(2)}%;--c:${relColor(n.color)}"${editing ? ` data-rel="${bp}.nodes.${ni}" title="끌어서 옮기기"` : ''}>
        <div class="rel-diamond"></div>
        <div class="rel-node-in">${relSym(n)}
          ${n.sub ? `<span class="rel-sub">${esc(n.sub)}</span>` : ''}
          <span class="rel-name">${esc(n.name || (editing ? '이름' : ''))}</span></div>
      </div>`;
    }).join('');
    // 관계 표: 줄은 '누가', 칸은 '누구에게'
    const cellOf = (a, t) => edges.find(e => e.from === a.id && e.to === t.id)?.label || '';
    const nm = n => `<span class="rel-nm">${relSym(n, 'rel-d-sym')}<span>${esc(n.name || '이름 없음')}</span></span>`;
    const detail = b.detail !== 'hide' && nodes.length > 1 && edges.length ? `<div class="rel-table-wrap"><table class="rel-table">
        <caption>줄의 인물이 칸의 인물에게 가진 감정</caption>
        <thead><tr><th scope="col" class="rel-corner"><span>누가 ↓</span><span>누구에게 →</span></th>${nodes.map(n => `<th scope="col"${n.id === fid ? ' class="hl"' : ''}>${nm(n)}</th>`).join('')}</tr></thead>
        <tbody>${nodes.map(a => `<tr${a.id === fid ? ' class="hl"' : ''}><th scope="row">${editing ? nm(a) : `<button type="button" class="rel-pick" data-act="rel-focus" data-bid="${esc(b.id)}" data-nid="${esc(a.id)}" aria-pressed="${a.id === fid}">${nm(a)}</button>`}</th>${nodes.map(t => a === t
          ? '<td class="self"></td>'
          : `<td${t.id === fid ? ' class="hl"' : ''}>${esc(cellOf(a, t)) || '<span class="none">없음</span>'}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>` : '';
    // 좁은 화면에서는 판 위 글씨가 너무 작아져, 고른 인물의 관계를 판 아래 목록으로 보여 준다
    const fn = fid && byId[fid];
    const flist = (rows, who) => rows.length ? `<dl>${rows.map(([n, label]) => `<div class="rel-fl-row"><dt>${nm(n)}</dt><dd>${esc(label) || '<span class="none">없음</span>'}</dd></div>`).join('')}</dl>` : '';
    const focusList = fn ? `<div class="rel-focus-list">
        <section><h4>${nm(fn)} → 다른 인물</h4>${flist(edges.filter(e => e.from === fid && byId[e.to] && e.to !== fid).map(e => [byId[e.to], e.label]))}</section>
        <section><h4>다른 인물 → ${nm(fn)}</h4>${flist(edges.filter(e => e.to === fid && byId[e.from] && e.from !== fid).map(e => [byId[e.from], e.label]))}</section>
      </div>` : '';
    let edit = '';
    if (editing) {
      const opt = cur => nodes.map(n => `<option value="${esc(n.id)}"${n.id === cur ? ' selected' : ''}>${esc(n.name || '이름 없음')}</option>`).join('');
      const nrows = nodes.map((n, ni) => {
        const np = `${bp}.nodes.${ni}`;
        return `<div class="rel-row">
          <input class="rel-in sym" data-val="${np}.symbol" value="${esc(n.symbol)}" maxlength="4" placeholder="기호" aria-label="기호">
          <input class="rel-in" data-val="${np}.name" value="${esc(n.name)}" maxlength="30" placeholder="이름" aria-label="이름">
          <input class="rel-in" data-val="${np}.sub" value="${esc(n.sub)}" maxlength="30" placeholder="작은 글씨 (선택)" aria-label="작은 글씨">
          <input type="color" data-val="${np}.color" value="${relColor(n.color)}" aria-label="색" title="기호와 화살표 색">
          ${upload(n.image ? '그림 바꾸기' : '그림', `${np}.image`, 400)}${n.image ? btn('그림 빼기', 'image-clear', `data-path="${np}.image"`) : ''}
          ${btn('삭제', 'rel-node-del', `data-path="${bp}" data-i="${ni}"`, 'danger')}
        </div>`;
      }).join('');
      const erows = edges.map((e, ei) => {
        const ep = `${bp}.edges.${ei}`;
        return `<div class="rel-row">
          <select data-val="${ep}.from" aria-label="누가">${opt(e.from)}</select><span class="rel-arrow">→</span>
          <select data-val="${ep}.to" aria-label="누구에게">${opt(e.to)}</select>
          <input class="rel-in wide" data-val="${ep}.label" value="${esc(e.label)}" maxlength="40" placeholder="감정 (쉼표로 줄바꿈)" aria-label="감정">
          ${Number.isFinite(+e.lx) && e.lx !== undefined ? btn('글 자리 자동', 'rel-label-auto', `data-path="${ep}"`) : ''}
          ${arrDel(`${bp}.edges`, ei)}
        </div>`;
      }).join('');
      edit = `<div class="rel-edit">
        <p class="rel-hint">판 위의 인물과 감정 글을 끌어서 자리를 옮깁니다. 기호 칸에는 ♠ ♥ ★ 같은 글자나 이모지를 넣거나, 그림을 올려 대신 씁니다.</p>
        <div class="rel-edit-col"><h4>인물</h4>${nrows}${btn('인물 추가', 'arr-add', `data-path="${bp}.nodes" data-kind="rnode"`)}</div>
        <div class="rel-edit-col"><h4>관계 (A → B: A가 B에게 가진 감정)</h4>${erows}${nodes.length > 1 ? btn('관계 추가', 'arr-add', `data-path="${bp}.edges" data-kind="redge"`) : ''}</div>
      </div>`;
    }
    return `<section class="relation">
      <header class="structure-head">
        ${ed(`${bp}.title`, b.title, { tag: 'h2', cls: 'sec-title', ph: '관계도 제목' })}
        ${ed(`${bp}.lead`, b.lead, { cls: 'sec-lead', ph: '읽는 법이나 짧은 설명' })}
      </header>
      ${editing ? '' : `<p class="rel-guide">${fid ? `<b>${esc(byId[fid]?.name || '')}</b>의 관계만 보고 있습니다. 다른 인물을 누르면 바뀌고, 같은 인물을 다시 누르면 전체 선을 봅니다` : '인물을 누르면 그 인물이 주고받는 감정이 보입니다'}</p>`}
      <div class="rel-scroll"><div class="rel-board${fid ? ' focus' : ''}" data-relb="${bp}">${relSvg(b)}${nodeHtml}</div></div>
      ${focusList}
      ${detail}
      ${edit}
    </section>`;
  }

  // ── 블록: 차례 ────────────────────────────
  function blockIndex(b, bp) {
    const rows = world.pages.map(p => `<li class="index-row">
        <a class="index-title" href="#/${p.id}">${esc(p.title || '제목 없음')}</a>
        <div>${p.lead ? `<p class="index-lead">${esc(p.lead)}</p>` : ''}
          ${subLinks(p) ? `<div class="index-subs">${subLinks(p)}</div>` : ''}</div>
      </li>`).join('');
    const head = b.title || editing ? `<div class="index-head">${ed(`${bp}.title`, b.title, { tag: 'h2', cls: 'sec-title', ph: '차례 제목 (비워 두면 숨김)' })}</div>` : '';
    return `<section class="index-wrap">${head}<ul class="index">${rows}</ul></section>`;
  }

  // ── 블록: 인물 모음 ─────────────────────────
  function picked(b) {
    const cur = ui.pick[b.id];
    if (cur && b.groups[cur.gi]?.items[cur.ii]) return cur;
    const gi = b.groups.findIndex(g => g.items.length);
    return gi < 0 ? null : (ui.pick[b.id] = { gi, ii: 0 });
  }
  function blockCast(b, bp) {
    const cur = picked(b);
    const d0 = `data-b="${bp}"`;
    if (!cur && !editing) return `<div class="cast"><div class="empty" style="grid-column:1/-1"><p>아직 등록된 인물이 없습니다</p></div></div>`;
    const groups = b.groups.map((g, gi) => {
      const gp = `${bp}.groups.${gi}`;
      const names = g.items.map((c, ii) => `<li${dragAttr(`${gp}.items`, ii, 'char', true)}><button type="button" class="cast-pick${c.mark ? ' marked' : ''}" role="tab"
          aria-selected="${!!cur && cur.gi === gi && cur.ii === ii}" data-act="char-pick" ${d0} data-g="${gi}" data-i="${ii}"
          data-mirror="${gp}.items.${ii}.title">${esc(c.title || '이름 없음')}</button></li>`).join('');
      const tools = editing ? `<div class="tools" style="margin-bottom:8px">
          ${grip('묶음')}<span class="spacer"></span>${arrDel(`${bp}.groups`, gi, '묶음 삭제')}
        </div>` : '';
      return `<div class="cast-group" id="b-${g.id}"${dragAttr(`${bp}.groups`, gi, 'grp')}>
        ${ed(`${gp}.title`, g.title, { tag: 'h2', cls: 'cast-group-title', ph: '묶음 이름', plain: true })}
        ${tools}
        <ul role="tablist"${dropAttr(`${gp}.items`, 'char')}>${names}</ul>
        ${editing ? `<button type="button" class="add-btn" data-act="char-add" ${d0} data-g="${gi}">인물 추가</button>` : ''}
      </div>`;
    }).join('');

    let view = '';
    if (cur) {
      const c = b.groups[cur.gi].items[cur.ii];
      const p = `${bp}.groups.${cur.gi}.items.${cur.ii}`;
      const count = b.groups[cur.gi].items.length;
      const d = `${d0} data-g="${cur.gi}" data-i="${cur.ii}"`;
      const showPortrait = c.image || editing;
      const portrait = showPortrait ? `<figure class="portrait">
          ${c.image ? `<img src="${esc(c.image)}" alt="${esc(c.title)}의 초상">` : '<div class="portrait-empty">초상이 아직 없습니다</div>'}
          ${editing ? `<div class="portrait-tools">${upload(c.image ? '초상 바꾸기' : '초상 올리기', `${p}.image`)}${c.image ? btn('지우기', 'image-clear', `data-path="${p}.image"`) : ''}</div>` : ''}
        </figure>` : '';
      const facts = (c.facts || []).map((f, fi) => `<div class="fact"${dragAttr(`${p}.facts`, fi, 'fact')}>
          ${editing ? grip('정보 줄') : ''}
          ${ed(`${p}.facts.${fi}.k`, f.k, { tag: 'dt', ph: '항목' })}
          ${ed(`${p}.facts.${fi}.v`, f.v, { tag: 'dd', ph: '내용' })}
          ${editing ? arrDel(`${p}.facts`, fi) : ''}
        </div>`).join('');
      const tools = editing ? `<div class="tools item-tools">
          ${btn('정보 줄 추가', 'arr-add', `data-path="${p}.facts" data-kind="fact"`)}
          ${markBox(`${p}.mark`, c.mark)}
          ${btn('앞으로', 'char-move', `${d} data-dir="-1"${cur.ii === 0 ? ' disabled' : ''}`)}
          ${btn('뒤로', 'char-move', `${d} data-dir="1"${cur.ii === count - 1 ? ' disabled' : ''}`)}
          ${btn('인물 복제', 'char-dup', d)}
          ${btn('인물 삭제', 'char-del', d, 'danger')}
        </div>` : '';
      view = `<div class="cast-view${showPortrait ? '' : ' no-portrait'}">
        ${portrait}
        <article class="profile${c.mark ? ' marked' : ''}">
          ${ed(`${p}.title`, c.title, { tag: 'h2', cls: 'profile-name', ph: '이름', plain: true })}
          ${ed(`${p}.sub`, c.sub, { cls: 'profile-latin', ph: '원어 표기' })}
          ${ed(`${p}.epithet`, c.epithet, { cls: 'profile-epithet', ph: '칭호나 역할' })}
          ${ed(`${p}.affiliation`, c.affiliation, { cls: 'profile-aff', ph: '소속' })}
          ${ed(`${p}.quote`, c.quote, { tag: 'blockquote', cls: 'profile-quote', ph: '대사 한 줄' })}
          ${ed(`${p}.body`, c.body, { cls: 'profile-body', ph: '소개. 빈 줄로 문단을 나눕니다', multi: true })}
          ${facts || editing ? `<dl class="facts">${facts}</dl>` : ''}
          ${tools}
        </article>
      </div>`;
    } else if (editing) {
      view = `<div class="empty"><p>왼쪽에서 인물을 추가하면 이름과 소개, 초상을 채워 넣을 수 있습니다</p></div>`;
    }
    return `<div class="cast">
      <div class="cast-list">${groups}${editing ? `<button type="button" class="add-btn" data-act="arr-add" data-path="${bp}.groups" data-kind="group">묶음 추가</button>` : ''}</div>
      ${view || '<div></div>'}
    </div>`;
  }

  // ── 블록: 항목 묶음 ─────────────────────────
  function blockItems(b, bp) {
    const items = b.items || [];
    if (!items.length && !editing) return '';
    const layout = LAYOUTS.some(l => l[0] === b.layout) ? b.layout : 'list';
    const tag = layout === 'sequence' ? 'ol' : 'ul';
    const html = items.map((it, ii) => {
      const p = `${bp}.items.${ii}`;
      const tools = editing ? `<div class="tools item-tools hover-tools">
          ${markBox(`${p}.mark`, it.mark)}
          ${btn('복제', 'arr-dup', `data-path="${bp}.items" data-i="${ii}"`)}
          ${arrDel(`${bp}.items`, ii)}
        </div>` : '';
      return `<li class="item${it.mark ? ' marked' : ''}"${dragAttr(`${bp}.items`, ii, 'item')}>
        ${editing ? grip('항목') : ''}
        <div class="item-head">
          ${ed(`${p}.title`, it.title, { tag: 'h3', cls: 'item-title', ph: '이름' })}
          ${ed(`${p}.sub`, it.sub, { cls: 'item-sub', ph: '부제' })}
        </div>
        ${ed(`${p}.body`, it.body, { cls: 'item-body', ph: '설명', multi: true })}
        ${tools}
      </li>`;
    }).join('');
    const add = editing ? `<li class="item item-add"><button type="button" class="add-btn" data-act="arr-add" data-path="${bp}.items" data-kind="item">항목 추가</button></li>` : '';
    const cols = layout === 'cards' && /^[1-4]$/.test(String(b.cols || '')) ? ` cols-${b.cols}` : '';
    return `<${tag} class="items ${layout}${cols}"${dropAttr(`${bp}.items`, 'item')}>${html}${add}</${tag}>`;
  }

  // ── 블록: 글, 제목, 그림, 인용, 구분선 ───────────
  function blockFlow(b, bp) {
    switch (b.type) {
      case 'text': return ed(`${bp}.html`, b.html, { cls: 'blk-text sec-body', ph: '글을 쓰세요. 위의 도구 막대로 글꼴, 색, 목록, 정렬을 바꿉니다', multi: true });
      case 'heading': return ed(`${bp}.text`, b.text, { tag: b.level === 3 ? 'h4' : 'h3', cls: `blk-heading lv-${b.level === 3 ? 3 : 2}`, ph: '제목' });
      case 'items': return blockItems(b, bp);
      case 'quote': return `<figure class="blk-quote">
          ${ed(`${bp}.html`, b.html, { tag: 'blockquote', cls: 'blk-quote-text', ph: '인용할 문장', multi: true })}
          ${ed(`${bp}.cite`, b.cite, { tag: 'figcaption', cls: 'blk-quote-cite', ph: '말한 사람이나 출처' })}
        </figure>`;
      case 'divider': return '<hr class="blk-hr">';
      case 'image': {
        const img = b.src ? `<img src="${esc(b.src)}" alt="${esc(txt(b.caption))}">`
          : editing ? '<div class="blk-image-empty">그림이 아직 없습니다</div>' : '';
        if (!img) return '';
        const tools = editing ? `<div class="blk-image-tools">${upload(b.src ? '그림 바꾸기' : '그림 올리기', `${bp}.src`, 2000)}${b.src ? btn('그림 지우기', 'image-clear', `data-path="${bp}.src"`) : ''}</div>` : '';
        return `<figure class="blk-image size-${esc(b.size || 'wide')}">
          <div class="blk-image-frame">${img}${tools}</div>
          ${ed(`${bp}.caption`, b.caption, { tag: 'figcaption', cls: 'blk-image-cap', ph: '그림 설명' })}
        </figure>`;
      }
      default: return '';
    }
  }

  // ── 블록 테두리 (수정 중일 때) ──────────────────
  function blockSettings(b, bp) {
    switch (b.type) {
      case 'band': return sel('바탕', `${bp}.tone`, [['light', '종이'], ['dark', '엘레이마의 침식']], b.tone || 'light');
      case 'items': return sel('배치', `${bp}.layout`, LAYOUTS, b.layout)
        + (b.layout === 'cards' ? sel('한 줄에', `${bp}.cols`, COLS, b.cols || '') : '');
      case 'heading': return sel('크기', `${bp}.level`, [[2, '크게'], [3, '작게']], b.level || 2);
      case 'relation': return sel('관계 표', `${bp}.detail`, [['show', '보이기'], ['hide', '숨기기']], b.detail || 'show');
      case 'image': return sel('크기', `${bp}.size`, [['small', '작게'], ['half', '절반'], ['wide', '넓게'], ['full', '꽉 차게']], b.size || 'wide');
      default: return '';
    }
  }
  function blockBar(b, arr, i) {
    return `<div class="blk-bar tools">
      ${grip('블록')}<span class="blk-name">${BLOCKS[b.type]?.name || b.type}</span>
      ${blockSettings(b, `${arr}.${i}`)}
      <span class="spacer"></span>
      ${btn('복제', 'blk-dup', `data-path="${arr}" data-i="${i}"`)}
      ${btn('삭제', 'blk-del', `data-path="${arr}" data-i="${i}"`, 'danger')}
    </div>`;
  }
  const inserter = (arr, at, last = false) => editing
    ? `<div class="ins${last ? ' last' : ''}"><button type="button" class="ins-btn" data-act="blk-menu" data-path="${arr}" data-at="${at}">+ 블록 추가</button></div>` : '';

  // 블록들을 그린다. '구역' 블록은 뒤따르는 흐름 블록을 오른쪽 칸에 담는다.
  function renderBlocks(arr, blocks) {
    let html = editing ? inserter(arr, 0) : '';
    let band = null;
    const flush = () => {
      if (!band) return;
      const { b, i, body, end } = band;
      if (b) {
        const bp = `${arr}.${i}`;
        html += `<section class="sec blk band${b.tone === 'dark' ? ' dark' : ''}" id="b-${b.id}"${dragAttr(arr, i, 'blk')}${editing ? ` data-end="${end}"` : ''}>
          <div class="sec-in">
            ${editing ? blockBar(b, arr, i) : ''}
            <header class="sec-head">
              ${ed(`${bp}.title`, b.title, { tag: 'h2', cls: 'sec-title', ph: '구역 이름', plain: true })}
              ${ed(`${bp}.sub`, b.sub, { cls: 'sec-sub', ph: '원어 표기나 부제' })}
              ${ed(`${bp}.lead`, b.lead, { cls: 'sec-lead', ph: '한 문장 요약' })}
            </header>
            <div class="sec-main">${editing ? inserter(arr, i + 1) : ''}${body.join('')}</div>
          </div>
        </section>`;
      } else {
        html += `<section class="sec loose"><div class="sec-in"><div class="sec-main">${body.join('')}</div></div></section>`;
      }
      band = null;
    };
    blocks.forEach((b, i) => {
      const def = BLOCKS[b.type];
      if (!def) return;
      const bp = `${arr}.${i}`;
      if (b.type === 'band') { flush(); band = { b, i, body: [], end: i + 1 }; return; }
      if (def.full) {
        flush();
        html += `<div class="blk full bt-${b.type}" id="b-${b.id}"${dragAttr(arr, i, 'blk')}>
          ${editing ? `<div class="blk-bar-wrap">${blockBar(b, arr, i)}</div>` : ''}
          ${render[b.type](b, bp)}
        </div>${inserter(arr, i + 1)}`;
        return;
      }
      if (!band) band = { b: null, i, body: [], end: i + 1 };
      const inner = blockFlow(b, bp);
      if (!inner && !editing) return;
      band.body.push(`<div class="blk flow bt-${b.type}" id="b-${b.id}"${dragAttr(arr, i, 'blk')}>
          ${editing ? blockBar(b, arr, i) : ''}${inner}
        </div>${inserter(arr, i + 1)}`);
      band.end = i + 1;
    });
    flush();
    if (editing && !blocks.length) html = `<div class="blk-empty"><p>아직 블록이 없습니다. 아래 버튼으로 구역, 글, 그림, 인물 모음 같은 블록을 넣으세요</p>${inserter(arr, 0, true)}</div>`;
    return html;
  }
  render.hero = blockHero;
  render.structure = blockStructure;
  render.relation = blockRelation;
  render.index = blockIndex;
  render.cast = blockCast;

  // ── 페이지 머리 ────────────────────────────
  function pageHead(page, pi) {
    const tools = editing ? `<div class="tools page-tools">
      <span>메뉴</span><span class="spacer"></span>
      ${btn('메뉴 앞으로', 'page-move', `data-p="${pi}" data-dir="-1"${pi === 0 ? ' disabled' : ''}`)}
      ${btn('메뉴 뒤로', 'page-move', `data-p="${pi}" data-dir="1"${pi === world.pages.length - 1 ? ' disabled' : ''}`)}
      ${btn('메뉴 복제', 'page-dup', `data-p="${pi}"`)}
      ${btn('메뉴 삭제', 'page-del', `data-p="${pi}"`, 'danger')}
    </div>` : '';
    return `<header class="page-head">
      ${tools}
      ${ed(`pages.${pi}.title`, page.title, { tag: 'h1', cls: 'page-title', ph: '메뉴 이름', plain: true })}
      ${ed(`pages.${pi}.lead`, page.lead, { cls: 'page-lead', ph: '한 문장 소개', plain: true })}
      ${bands(page).length > 1 ? `<nav class="page-subs" aria-label="소제목">${subLinks(page)}</nav>` : ''}
    </header>`;
  }

  // ── 사이트 모양 (글꼴과 색) ─────────────────────
  const THEME_DEFAULT = { paper: '#F6F3FB', ink: '#2B2350', accent: '#5546A3', plum: '#5A2A5E', body: 'Pak Yong Jun', display: 'PyeongChang Peace', ui: 'DungGeunMo' };
  const fontStack = (f, fallback) => `"${f}", ${fallback}`;
  function applyTheme() {
    const t = { ...THEME_DEFAULT, ...(world.meta.theme || {}) };
    const r = document.documentElement.style;
    r.setProperty('--paper', t.paper);
    r.setProperty('--ink', t.ink);
    r.setProperty('--accent', t.accent);
    r.setProperty('--plum', t.plum);
    r.setProperty('--serif', fontStack(t.body, '"Gowun Batang", serif'));
    r.setProperty('--display', fontStack(t.display, '"Gowun Batang", serif'));
    r.setProperty('--ui', fontStack(t.ui, '"IBM Plex Sans KR", sans-serif'));
    [t.body, t.display, t.ui].forEach(loadFont);
  }

  // ── 전체 그리기 ───────────────────────────
  function render(keepScroll = true) {
    const y = scrollY;
    const page = world.pages[route.pi];
    applyTheme();
    document.body.classList.toggle('editing', editing);
    const site = world.meta.title || '세계관';
    document.title = page ? `${page.title} | ${site}` : `${site} 세계관`;
    $('.brand').textContent = site;
    $('#nav').innerHTML = world.pages.map((p, i) => {
      const subs = bands(p).map(b => `<li><a href="#/${p.id}/${b.id}">${esc(b.title)}</a></li>`).join('');
      return `<li class="nav-item"${dragAttr('pages', i, 'page', true)}><a class="nav-top"${editing ? ' draggable="false"' : ''} href="#/${p.id}"${i === route.pi ? ' aria-current="page"' : ''}>${esc(p.title || '제목 없음')}</a>${subs ? `<ul class="nav-sub">${subs}</ul>` : ''}</li>`;
    }).join('');
    $('#main').innerHTML = page
      ? pageHead(page, route.pi) + renderBlocks(`pages.${route.pi}.blocks`, page.blocks)
      : renderBlocks('home.blocks', world.home.blocks);
    $('#editbar').hidden = !editing;
    $('#fmtbar').hidden = !editing;
    if (!editing) { closeColor(); closeFonts(); closeBlockMenu(); $('#settings').hidden = true; }
    document.body.classList.toggle('fmt-on', editing);
    ensureFonts($('#main'));
    syncFmt();
    syncBar();
    if (keepScroll) scrollTo({ top: y, behavior: 'instant' });
  }

  // ── 알림과 로그인 ──────────────────────────
  let toastTimer;
  function toast(msg, withUndo = false) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${withUndo ? btn('되돌리기', 'undo') : ''}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 6000);
  }
  let afterLogin = null;
  let loginMode = 'in';
  function setLoginMode(mode) {
    loginMode = mode;
    const f = $('#login-form'), up = mode === 'up';
    $('#login').classList.toggle('up', up);
    $$('[data-mode]', f).forEach(t => t.setAttribute('aria-selected', t.dataset.mode === mode));
    f.nickname.required = up;
    f.password2.required = up;
    f.password.autocomplete = up ? 'new-password' : 'current-password';
    $('#login-submit').textContent = up ? '가입하기' : '로그인';
    $('#login-note').textContent = up
      ? '가입하면 닉네임으로 활동해요. 사이트 수정은 주인이 관리자로 지정한 사람만 할 수 있어요'
      : (afterLogin ? '로그인하면 화면에서 바로 고치고 저장할 수 있어요' : '이메일과 비밀번호로 로그인해요');
    $('#login-error').hidden = true;
  }
  function openLogin(note, then = null, mode = 'in') {
    afterLogin = then;
    setLoginMode(mode);
    if (note) $('#login-note').textContent = note;
    $('#login').showModal();
  }
  const AUTH_MSG = {
    invalid_credentials: '이메일이나 비밀번호가 맞지 않아요. 다시 확인해 주세요',
    email_not_confirmed: '아직 메일 확인을 하지 않았어요. 가입할 때 받은 메일의 링크를 눌러 주세요',
    user_already_exists: '이미 가입된 이메일이에요. 로그인해 주세요',
    weak_password: '비밀번호가 너무 쉬워요. 6자 이상으로 더 길게 만들어 주세요',
    signup_disabled: '지금은 가입을 받지 않아요',
    over_email_send_rate_limit: '확인 메일을 너무 많이 보냈어요. 잠시 뒤에 다시 시도해 주세요',
    over_request_rate_limit: '요청이 너무 많아요. 잠시 뒤에 다시 시도해 주세요',
    email_address_invalid: '쓸 수 없는 이메일 주소예요. 다른 주소로 시도해 주세요',
    validation_failed: '이메일 주소 형식을 확인해 주세요'
  };
  $('#login-form').addEventListener('click', e => {
    const t = e.target.closest('[data-mode]');
    if (t) setLoginMode(t.dataset.mode);
  });
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = $('#login-submit'), err = $('#login-error');
    const fail = m => { err.textContent = m; err.hidden = false; };
    err.hidden = true;
    const email = f.email.value.trim();
    if (loginMode === 'up') {
      const nick = f.nickname.value.trim();
      if (!nick || nick.length > 20) return fail('닉네임은 1~20자로 정해 주세요');
      if (f.password.value.length < 6) return fail('비밀번호는 6자 이상이어야 해요');
      if (f.password.value !== f.password2.value) return fail('비밀번호 확인이 맞지 않아요');
      b.disabled = true;
      try {
        const r = await api.signUp(email, f.password.value, nick);
        f.password.value = f.password2.value = '';
        $('#login').close();
        if (r === 'in') { await refreshMe(); toast('가입했어요. 환영해요!'); }
        else toast(`${email} 로 확인 메일을 보냈어요. 메일의 링크를 누르면 가입이 끝나요`);
      } catch (x) { fail(AUTH_MSG[x.message] || '가입하지 못했어요. 잠시 뒤에 다시 시도해 주세요'); }
      b.disabled = false;
      return;
    }
    b.disabled = true;
    try {
      await api.signIn(email, f.password.value);
      f.password.value = '';
      $('#login').close();
      await refreshMe();
      const then = afterLogin; afterLogin = null;
      if (then) then();
      else toast(`${me?.nickname || ''}님, 어서 오세요`);
    } catch (x) { fail(AUTH_MSG[x.message] || '로그인하지 못했어요. 잠시 뒤에 다시 시도해 주세요'); }
    b.disabled = false;
  });

  // 닉네임 바꾸기
  $('#nick-form').addEventListener('submit', async e => {
    e.preventDefault();
    const v = e.target.nick.value.trim(), err = $('#nick-error');
    if (!v || v.length > 20) { err.textContent = '닉네임은 1~20자로 정해 주세요'; err.hidden = false; return; }
    try {
      await api.rpc('set_nickname', { nick: v });
      $('#nick-dlg').close();
      await refreshMe();
      toast('닉네임을 바꿨어요');
    } catch { err.textContent = '바꾸지 못했어요. 다시 시도해 주세요'; err.hidden = false; }
  });

  // 회원 관리 (주인만)
  async function loadMembers() {
    const box = $('#members-list');
    box.innerHTML = '<p class="login-note">불러오는 중</p>';
    let rows;
    try { rows = await api.rpc('list_members'); }
    catch { box.innerHTML = '<p class="login-error">회원 목록을 불러오지 못했어요</p>'; return; }
    const day = d => (d ? new Date(d).toLocaleDateString('ko-KR') : '-');
    box.innerHTML = `<table class="members-table"><thead><tr><th>닉네임</th><th>이메일</th><th>가입</th><th>등급</th></tr></thead><tbody>${
      rows.map(m => `<tr><td>${esc(m.nickname)}</td><td class="mem-email">${esc(m.email)}</td><td>${day(m.created_at)}</td><td>${
        m.role === 'owner' ? '<span class="mem-owner">주인</span>'
          : `<select data-member="${esc(m.id)}" data-name="${esc(m.nickname)}">${opts([['member', '회원'], ['admin', '관리자']], m.role)}</select>`
      }</td></tr>`).join('')}</tbody></table>
      <p class="login-note">관리자는 사이트 내용을 고치고 저장할 수 있어요. 바꾸면 바로 적용돼요</p>`;
  }
  $('#members-dlg').addEventListener('change', async e => {
    const s = e.target.closest('[data-member]');
    if (!s) return;
    s.disabled = true;
    try {
      await api.rpc('set_member_role', { target: s.dataset.member, new_role: s.value });
      toast(`${s.dataset.name}님을 ${ROLE_NAME[s.value]}(으)로 바꿨어요`);
    } catch { toast('등급을 바꾸지 못했어요. 다시 시도해 주세요'); loadMembers(); }
    s.disabled = false;
  });
  // 수정 권한이 있을 때만 fn 을 실행한다
  async function withEditor(fn) {
    if (!ONLINE) return fn();
    if (!await api.ready()) return openLogin('', () => withEditor(fn));
    await refreshMe();
    if (canEdit()) fn();
    else toast('수정은 관리자만 할 수 있어요. 사이트 주인에게 관리자 권한을 받아 주세요');
  }

  // ── 글 고치기 ─────────────────────────────
  document.addEventListener('input', e => {
    const el = e.target.closest?.('[data-bind]');
    if (!el) return;
    if (el.hasAttribute('data-rich')) {
      normalizeSizes(el);
      const html = clean(el.innerHTML);
      let v;
      if (!el.textContent.trim() && !/<(ul|ol)\b/.test(html)) { v = ''; if (el.innerHTML !== '') el.innerHTML = ''; }
      else v = /<[a-z]/i.test(html) ? html : el.textContent.replace(/ /g, ' ');
      setPath(el.dataset.bind, v);
      touch();
      return;
    }
    let v = el.innerText.replace(/ /g, ' ').replace(/\n+$/, '');
    if (!el.hasAttribute('data-multi')) v = v.replace(/\n/g, ' ');
    if (!v.trim()) { v = ''; if (el.innerHTML !== '') el.innerHTML = ''; }
    setPath(el.dataset.bind, v);
    $$(`[data-mirror="${el.dataset.bind}"]`).forEach(m => { m.textContent = v || '이름 없음'; });
    touch();
  });
  document.addEventListener('focusout', e => { // 메뉴 이름이나 구역 이름을 고쳤으면 상단 메뉴에도 반영
    if (e.target.matches?.('.page-title, .page-lead, .sec-title, .cast-group-title')) render();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing && e.target.matches?.('[data-bind]:not([data-multi])')) {
      e.preventDefault();
      e.target.blur();
    }
  });
  // 붙여 넣을 때는 다른 곳의 서식을 끌고 오지 않도록 글자만 넣는다
  document.addEventListener('paste', e => {
    const el = e.target.closest?.('[data-bind]');
    if (!el || (CE !== 'true' && !el.hasAttribute('data-rich'))) return;
    e.preventDefault();
    let t = e.clipboardData.getData('text/plain');
    if (!el.hasAttribute('data-multi')) t = t.replace(/\s*\n\s*/g, ' ');
    document.execCommand('insertText', false, t);
  });

  // ── 문서 편집 도구 막대 ─────────────────────
  // execCommand 가 만든 font-size 키워드(small, large…)를 글자 크기에 비례하는 em 으로 바꾼다
  function normalizeSizes(root) {
    root.querySelectorAll('[style*="font-size"]').forEach(s => { if (SIZES[s.style.fontSize]) s.style.fontSize = `${SIZES[s.style.fontSize]}em`; });
    root.querySelectorAll('font[size]').forEach(f => {
      const sp = document.createElement('span');
      sp.style.fontSize = `${[0, .75, .875, 1, 1.25, 1.5, 2, 2.5][+f.getAttribute('size')] || 1}em`;
      sp.append(...f.childNodes); f.replaceWith(sp);
    });
  }
  const fmt = { el: null, range: null };
  const fmtbar = $('#fmtbar');
  const POPS = () => [fmtbar, $('#colorpop'), $('#fontpop'), $('#settings')];
  function syncFmt() {
    const el = fmt.el;
    const on = !!el && editing && document.contains(el);
    fmtbar.classList.toggle('idle', !on);
    $$('button, select', fmtbar).forEach(c => { c.disabled = !on || (c.dataset.multiOnly != null && !el.hasAttribute('data-multi')); });
    const focusedPlain = document.activeElement?.matches?.('[data-bind]:not([data-rich])');
    $('#fmt-hint').textContent = on ? '' : focusedPlain
      ? '이 칸은 메뉴와 목록에도 쓰이는 이름이라 서식 없이 씁니다'
      : '서식을 넣을 글을 누르거나 드래그해 고르세요';
    if (!on) return;
    ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight'].forEach(c => {
      const b = $(`[data-fmt="${c}"]`, fmtbar);
      if (b) b.setAttribute('aria-pressed', document.queryCommandState(c));
    });
  }
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (!s.rangeCount) return;
    const node = s.anchorNode;
    const el = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('[data-rich]');
    if (el) { fmt.el = el; fmt.range = s.getRangeAt(0).cloneRange(); }
    else if (!POPS().some(x => x.contains(document.activeElement))) fmt.el = null;
    syncFmt();
  });
  function applyFmt(cmd, value = null) {
    const el = fmt.el;
    if (!el || !document.contains(el)) return;
    el.focus({ preventScroll: true });
    if (fmt.range) { const s = getSelection(); s.removeAllRanges(); s.addRange(fmt.range); }
    document.execCommand('styleWithCSS', false, !['removeFormat', 'formatBlock', 'createLink', 'unlink'].includes(cmd));
    document.execCommand(cmd, false, value);
    normalizeSizes(el);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    syncFmt();
  }
  fmtbar.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); }); // 글의 선택이 풀리지 않게
  fmtbar.addEventListener('click', e => {
    const fb = e.target.closest('[data-font-picker]');
    if (fb) { if (!fb.disabled) (fontpop.hidden ? openFonts(fb) : closeFonts()); return; }
    const cb = e.target.closest('[data-color-for]');
    if (cb) { if (!cb.disabled) (!pop.hidden && cp.btn === cb ? closeColor() : openColor(cb)); return; }
    const b = e.target.closest('button[data-fmt]');
    if (!b || b.disabled) return;
    if (b.dataset.fmt === 'createLink') {
      const url = prompt('연결할 주소를 넣으세요.\n다른 사이트는 https:// 로, 이 사이트 안의 메뉴는 #/메뉴id 로 시작합니다', 'https://');
      if (!url || !SAFE_HREF.test(url.trim())) { if (url) toast('https://, mailto:, #/ 로 시작하는 주소만 넣을 수 있습니다'); return; }
      applyFmt('createLink', url.trim());
      return;
    }
    applyFmt(b.dataset.fmt, b.dataset.value ?? null);
  });
  fmtbar.addEventListener('change', e => {
    const s = e.target.closest('select[data-fmt]');
    if (!s || !s.value) return;
    applyFmt(s.dataset.fmt, s.value);
    s.value = '';
  });

  // ── 글꼴 고르기 (구글 폰트) ──────────────────
  const loadedFonts = new Set(['Gowun Batang', 'IBM Plex Sans KR', ...FONTS.map(f => f[0])]);
  const gfUrl = (name, extra = '') => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}${extra}&display=swap`;
  function addCss(href) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href;
    document.head.append(l);
  }
  function loadFont(f) {
    if (!f || GENERIC.test(f) || loadedFonts.has(f) || !/^[A-Za-z0-9 ]+$/.test(f)) return;
    loadedFonts.add(f);
    const w = gfIndex().get(f)?.[3] || [];
    addCss(gfUrl(f, w.includes(400) && w.includes(700) ? ':wght@400;700' : ''));
  }
  // 글에 쓰인 구글 폰트를 찾아 불러온다
  function ensureFonts(root) {
    root?.querySelectorAll('[style*="font-family"]').forEach(n => loadFont(fontName(n.style.fontFamily)));
  }
  const gfIndex = () => new Map((window.GOOGLE_FONTS || []).map(r => [r[0], r]));
  function loadCatalog() {
    if (window.GOOGLE_FONTS) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'fonts-catalog.js?v=20261212-5';
      sc.onload = res;
      sc.onerror = rej;
      document.head.append(sc);
    });
  }
  const fontpop = $('#fontpop');
  const fp = { filter: 'all', built: false, onPick: null };
  const sampleOf = r => (r[1] ? `${r[0]} 가나다` : r[0]);
  const lazy = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const b = e.target; lazy.unobserve(b);
    if (!loadedFonts.has(b.dataset.font)) addCss(gfUrl(b.dataset.font, `&text=${encodeURIComponent(b.dataset.sample)}`)); // 이름 글자만 받는다
    b.style.fontFamily = `"${b.dataset.font}", var(--ui)`;
  }), { root: $('#fp-list') }) : null;
  function buildFonts() {
    const local = `<li class="fp-group">이 사이트 글꼴</li>
      <li><button type="button" class="fp-item" data-font="__none">기본 글꼴 <span class="fp-meta">원래대로</span></button></li>`
      + FONTS.map(([f, n]) => `<li><button type="button" class="fp-item" data-font="${f}" data-local style="font-family:'${f}'">${n} <span class="fp-meta">${f}</span></button></li>`).join('');
    const rows = window.GOOGLE_FONTS || [];
    const gf = rows.map(r => `<li data-k="${r[1]}" data-c="${r[2]}" data-n="${r[0].toLowerCase()}"><button type="button" class="fp-item" data-font="${r[0]}" data-sample="${esc(sampleOf(r))}">${esc(sampleOf(r))} <span class="fp-meta">${r[1] ? '한글 · ' : ''}${r[2]}</span></button></li>`).join('');
    $('#fp-list').innerHTML = local + `<li class="fp-group" id="fp-gf-head">구글 폰트 ${rows.length.toLocaleString()}개</li>` + gf;
    if (lazy) $$('#fp-list [data-sample]').forEach(b => lazy.observe(b));
    fp.built = true;
  }
  function filterFonts() {
    const q = $('#fp-q').value.trim().toLowerCase();
    let shown = 0;
    $$('#fp-list li[data-n]').forEach(li => {
      const ok = (!q || li.dataset.n.includes(q))
        && (fp.filter === 'all' || (fp.filter === 'ko' ? li.dataset.k === '1' : li.dataset.c === fp.filter));
      li.hidden = !ok;
      if (ok) shown++;
    });
    const head = $('#fp-gf-head');
    if (head) head.textContent = `구글 폰트 ${shown.toLocaleString()}개`;
    $$('#fp-filters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === fp.filter));
  }
  function place(el, btn) {
    const r = btn.getBoundingClientRect();
    el.style.top = `${Math.min(r.bottom + 6, innerHeight - Math.min(el.offsetHeight, innerHeight - 16) - 8)}px`;
    el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8))}px`;
  }
  async function openFonts(btn, onPick = null) {
    closeColor(); closeBlockMenu();
    fp.onPick = onPick;
    fontpop.hidden = false;
    place(fontpop, btn);
    if (!fp.built) {
      $('#fp-list').innerHTML = '<li class="fp-group">글꼴 목록을 불러오는 중</li>';
      try { await loadCatalog(); } catch { /* 목록이 없어도 사이트 글꼴은 고를 수 있다 */ }
      buildFonts();
    }
    filterFonts();
    $('#fp-q').focus();
  }
  function closeFonts() { fontpop.hidden = true; }
  function previewFont(b) {
    const f = b.dataset.font;
    const pv = $('#fp-preview');
    if (f === '__none') { pv.style.fontFamily = ''; return; }
    if (!b.hasAttribute('data-local') && !loadedFonts.has(f)) { loadedFonts.add(f); addCss(gfUrl(f)); }
    pv.style.fontFamily = `"${f}", var(--ui)`;
  }
  function pickFont(f) {
    closeFonts();
    if (f !== '__none') loadFont(f);
    if (fp.onPick) { fp.onPick(f === '__none' ? '' : f); return; }
    applyFmt('fontName', f);
    if (f === '__none' && fmt.el) { // 임시 이름을 지워 원래 글꼴로 돌린다
      fmt.el.querySelectorAll('[style*="font-family"]').forEach(n => { if (fontName(n.style.fontFamily) === '__none') n.style.fontFamily = ''; });
      fmt.el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    $('#fmt-font-name').textContent = f === '__none' ? '글꼴' : (FONTS.find(x => x[0] === f)?.[1] || f);
  }
  fontpop.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  fontpop.addEventListener('input', e => { if (e.target.id === 'fp-q') filterFonts(); });
  fontpop.addEventListener('click', e => {
    const fb = e.target.closest('#fp-filters button');
    if (fb) { fp.filter = fb.dataset.f; filterFonts(); return; }
    const b = e.target.closest('.fp-item');
    if (b) pickFont(b.dataset.font);
  });
  fontpop.addEventListener('pointerover', e => { const b = e.target.closest('.fp-item'); if (b) previewFont(b); });
  fontpop.addEventListener('focusin', e => { const b = e.target.closest('.fp-item'); if (b) previewFont(b); });
  fontpop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeFonts(); fmt.el?.focus(); }
    else if (e.key === 'Enter' && e.target.id === 'fp-q') {
      e.preventDefault();
      const first = $$('#fp-list li[data-n]').find(li => !li.hidden);
      if (first) pickFont(first.querySelector('.fp-item').dataset.font);
    } else if (e.key === 'ArrowDown' && e.target.id === 'fp-q') {
      e.preventDefault();
      $$('#fp-list .fp-item').find(b => !b.closest('li').hidden)?.focus();
    }
  });

  // ── 색 고르기 (RGB) ─────────────────────────
  const pop = $('#colorpop');
  const cp = { cmd: 'foreColor', rgb: [85, 70, 163], btn: null, last: {}, onApply: null };
  const PRESETS = {
    foreColor: ['#2B2350', '#544D76', '#7A7494', '#5546A3', '#5A2A5E', '#8E2346', '#B4532A', '#2F6B57', '#2E5A8A', '#000000'],
    hiliteColor: ['#E6DDF8', '#F5D9E8', '#F7EBC2', '#DDEFE3', '#DCE8F5', '#F3E1D6'],
    theme: ['#F6F3FB', '#FFFFFF', '#F4EFE6', '#EEF2F6', '#2B2350', '#1F1A2E', '#5546A3', '#5A2A5E', '#8E2346', '#2F6B57']
  };
  const toHex = rgb => '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const parseHex = h => {
    const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(h).trim());
    if (!m) return null;
    const x = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1];
    return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16));
  };
  const recentKey = c => `moriverse.colors.${c}`;
  const recent = c => { try { return JSON.parse(localStorage.getItem(recentKey(c))) || []; } catch { return []; } };
  const swatch = c => `<button type="button" class="cp-sw" data-cp-color="${c}" title="${c}" aria-label="${c}" style="--sw:${c}"></button>`;
  function cpPaint(skip) {
    const h = toHex(cp.rgb);
    $$('[data-ch]', pop).forEach(i => { if (i !== skip) i.value = cp.rgb['rgb'.indexOf(i.dataset.ch)]; });
    if (skip?.id !== 'cp-hex') $('#cp-hex').value = h;
    if (skip?.id !== 'cp-native') $('#cp-native').value = h.toLowerCase();
    const pv = $('#cp-preview span');
    const fill = cp.cmd === 'hiliteColor' || cp.kind === 'bg';
    pv.style.color = fill ? '' : h;
    pv.style.background = fill ? h : '';
  }
  // o: { title, value, clearLabel, kind: 'fg'|'bg', onApply(hex|'') } — 사이트 설정에서 쓴다
  function openColor(btn, o = null) {
    closeFonts(); closeBlockMenu();
    cp.btn = btn;
    cp.onApply = o?.onApply || null;
    cp.cmd = o ? 'theme' : btn.dataset.colorFor;
    cp.kind = o?.kind || (cp.cmd === 'hiliteColor' ? 'bg' : 'fg');
    const fore = cp.cmd === 'foreColor';
    $('#cp-title').textContent = o?.title || (fore ? '글자색' : '형광 (글자 뒤 바탕색)');
    $('#cp-clear').textContent = o?.clearLabel || (fore ? '기본 색으로' : '형광 빼기');
    cp.rgb = parseHex(o?.value || cp.last[cp.cmd] || (fore ? '#5546A3' : '#F7EBC2'));
    $('#cp-presets').innerHTML = PRESETS[cp.cmd].map(swatch).join('');
    const rc = recent(cp.cmd);
    $('#cp-recent').innerHTML = rc.map(swatch).join('');
    $('#cp-recent').hidden = $('#cp-recent-label').hidden = !rc.length;
    cpPaint();
    pop.hidden = false;
    place(pop, btn);
  }
  function closeColor() { pop.hidden = true; }
  const MARK = '#010203'; // '색 빼기'에 쓰는 임시 표시 색
  function applyColor(value) {
    closeColor();
    if (value) {
      cp.last[cp.cmd] = value;
      localStorage.setItem(recentKey(cp.cmd), JSON.stringify([value, ...recent(cp.cmd).filter(c => c !== value)].slice(0, 8)));
    }
    if (cp.onApply) { cp.onApply(value); return; }
    const fore = cp.cmd === 'foreColor';
    if (value) (fore ? $('#fore-bar') : $('#hl-sample')).style.background = value;
    applyFmt(cp.cmd, value || MARK);
    if (!value && fmt.el) { // 임시 색을 지워 원래 색으로 돌린다
      fmt.el.querySelectorAll('[style]').forEach(n => {
        if (n.style.color === 'rgb(1, 2, 3)') n.style.color = '';
        if (n.style.backgroundColor === 'rgb(1, 2, 3)') n.style.backgroundColor = '';
      });
      fmt.el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  pop.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  pop.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.ch) {
      cp.rgb['rgb'.indexOf(t.dataset.ch)] = Math.max(0, Math.min(255, Math.round(+t.value) || 0));
      cpPaint(t);
    } else if (t.id === 'cp-hex' || t.id === 'cp-native') {
      const v = parseHex(t.value);
      if (v) { cp.rgb = v; cpPaint(t); }
    }
  });
  pop.addEventListener('click', e => {
    const sw = e.target.closest('[data-cp-color]');
    if (sw) { cp.rgb = parseHex(sw.dataset.cpColor); cpPaint(); return; }
    const a = e.target.closest('[data-cp]')?.dataset.cp;
    if (a === 'apply') applyColor(toHex(cp.rgb));
    else if (a === 'clear') applyColor('');
    else if (a === 'close') closeColor();
  });
  pop.addEventListener('dblclick', e => { const sw = e.target.closest('[data-cp-color]'); if (sw) applyColor(sw.dataset.cpColor); });
  pop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeColor(); fmt.el?.focus(); }
    else if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); applyColor(toHex(cp.rgb)); }
  });

  // ── 블록 추가 메뉴 ──────────────────────────
  const blockpop = $('#blockpop');
  const bm = { path: '', at: 0 };
  function openBlockMenu(b) {
    closeColor(); closeFonts();
    bm.path = b.dataset.path; bm.at = +b.dataset.at;
    blockpop.innerHTML = `<p class="bp-title">넣을 블록</p>` + ORDER.map(t => `<button type="button" class="bp-item" data-type="${t}">
        <span class="bp-name">${BLOCKS[t].name}</span><span class="bp-desc">${BLOCKS[t].desc}</span></button>`).join('');
    blockpop.hidden = false;
    place(blockpop, b);
    blockpop.querySelector('button')?.focus();
  }
  function closeBlockMenu() { if (blockpop) blockpop.hidden = true; }
  blockpop.addEventListener('click', e => {
    const b = e.target.closest('[data-type]');
    if (!b) return;
    closeBlockMenu();
    const arr = getPath(bm.path), blk = makeBlock(b.dataset.type);
    mutate(() => { arr.splice(bm.at, 0, blk); });
    const el = document.getElementById(`b-${blk.id}`);
    el?.scrollIntoView({ block: 'center', behavior: 'instant' });
    el?.querySelector('[contenteditable]')?.focus();
  });
  blockpop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeBlockMenu(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const all = $$('.bp-item', blockpop), i = all.indexOf(document.activeElement);
      all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    }
  });

  // 바깥을 누르면 열린 창을 닫는다
  document.addEventListener('pointerdown', e => {
    if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-color-for], [data-theme-color]')) closeColor();
    if (!fontpop.hidden && !fontpop.contains(e.target) && !e.target.closest('[data-font-picker], [data-theme-font]')) closeFonts();
    if (!blockpop.hidden && !blockpop.contains(e.target) && !e.target.closest('[data-act="blk-menu"]')) closeBlockMenu();
  });

  // ── 사이트 설정 ───────────────────────────
  const settings = $('#settings');
  const FONT_SLOTS = [['display', '제목 글꼴'], ['body', '본문 글꼴'], ['ui', '메뉴와 작은 글씨 글꼴']];
  const COLOR_SLOTS = [['paper', '바탕색', 'bg'], ['ink', '글자색', 'fg'], ['accent', '강조색 (밑줄, 선택 표시)', 'fg'], ['plum', '엘레이마 자주색', 'fg']];
  const fontLabel = f => FONTS.find(x => x[0] === f)?.[1] || f;
  function renderSettings() {
    const t = { ...THEME_DEFAULT, ...(world.meta.theme || {}) };
    settings.innerHTML = `<div class="st-head"><h2>사이트 설정</h2>${btn('닫기', 'settings-close')}</div>
      <label class="st-row">사이트 이름<input id="st-title" value="${esc(world.meta.title || '')}" placeholder="세계관 이름"></label>
      <p class="st-sub">글꼴</p>
      ${FONT_SLOTS.map(([k, n]) => `<div class="st-row"><span>${n}</span><button type="button" class="st-pick" data-theme-font="${k}" style="font-family:'${esc(t[k])}'">${esc(fontLabel(t[k]))}</button></div>`).join('')}
      <p class="st-sub">색</p>
      ${COLOR_SLOTS.map(([k, n]) => `<div class="st-row"><span>${n}</span><button type="button" class="st-pick st-color" data-theme-color="${k}"><i style="background:${esc(t[k])}"></i>${esc(t[k])}</button></div>`).join('')}
      <div class="st-foot">${btn('처음 글꼴과 색으로', 'theme-reset')}</div>`;
  }
  function setTheme(k, v) {
    mutate(() => {
      const t = world.meta.theme ||= {};
      if (v) t[k] = v; else delete t[k];
    });
    renderSettings();
  }
  settings.addEventListener('click', e => {
    const f = e.target.closest('[data-theme-font]');
    if (f) { openFonts(f, v => setTheme(f.dataset.themeFont, v)); return; }
    const c = e.target.closest('[data-theme-color]');
    if (c) {
      const k = c.dataset.themeColor, slot = COLOR_SLOTS.find(s => s[0] === k);
      const t = { ...THEME_DEFAULT, ...(world.meta.theme || {}) };
      openColor(c, { title: slot[1], value: t[k], kind: slot[2], clearLabel: '처음 색으로', onApply: v => setTheme(k, v) });
    }
  });
  settings.addEventListener('change', e => {
    if (e.target.id === 'st-title') mutate(() => { world.meta.title = e.target.value.trim(); });
  });

  // ── 선택, 체크, 파일 ───────────────────────
  function readImage(file, max) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        if (ONLINE) c.toBlob(b => (b ? resolve(b) : reject(new Error('read'))), 'image/webp', 0.86);
        else resolve(c.toDataURL('image/webp', 0.84));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('read')); };
      img.src = url;
    });
  }

  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.matches('[data-sel]')) {
      const v = t.value;
      mutate(() => setPath(t.dataset.sel, /\.level$/.test(t.dataset.sel) ? +v : v));
    } else if (t.matches('[data-val]')) { // 관계도 입력 칸. 다음 칸으로 넘어간 초점을 다시 그린 뒤에도 지킨다
      const path = t.dataset.val, v = t.value;
      setTimeout(() => {
        const next = document.activeElement?.dataset?.val;
        mutate(() => setPath(path, /\.(symbol|name|sub|label)$/.test(path) ? v.trim() : v));
        if (next) $(`[data-val="${next}"]`)?.focus();
      }, 0);
    } else if (t.matches('[data-check]')) {
      mutate(() => setPath(t.dataset.check, t.checked));
    } else if (t.matches('[data-upload]')) {
      const file = t.files[0], path = t.dataset.upload;
      if (!file) return;
      try {
        toast('그림을 올리는 중입니다');
        const out = await readImage(file, +t.dataset.max || 1100);
        const value = ONLINE ? await api.upload(out) : out;
        mutate(() => setPath(path, value));
        $('#toast').hidden = true;
      } catch (err) {
        if (err.message === 'auth') openLogin('로그인이 만료되었습니다. 다시 로그인한 뒤 그림을 올려 주세요');
        else if (err.message === 'read') toast('그림을 읽지 못했습니다. PNG, JPG, WebP 파일을 올려 주세요');
        else toast('그림을 올리지 못했습니다. 인터넷 연결과 온라인 설정 안내의 그림 저장소 설정을 확인해 주세요');
      }
    } else if (t.id === 'import-file') {
      const file = t.files[0];
      t.value = '';
      if (!file) return;
      try {
        const w = migrate(JSON.parse(await file.text()));
        if (!w) throw new Error();
        mutate(() => { world = w; });
        location.hash = '#/';
        toast('파일에서 세계관을 가져왔습니다. 저장을 눌러야 반영됩니다', true);
      } catch { toast('이 파일은 가져올 수 없습니다. 이 사이트에서 내보낸 JSON 파일을 선택해 주세요'); }
    }
  });

  // ── 버튼 동작 ─────────────────────────────
  function move(arr, i, dir) {
    const j = i + dir;
    if (j < 0 || j >= arr.length) return i;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return j;
  }
  // 복제할 때 id 를 새로 매긴다
  function reId(o) {
    if (Array.isArray(o)) return o.map(reId);
    if (o && typeof o === 'object') {
      const out = {};
      Object.entries(o).forEach(([k, v]) => { out[k] = k === 'id' ? uid() : reId(v); });
      return out;
    }
    return o;
  }
  const castAt = b => ({ blk: getPath(b.dataset.b), gi: +b.dataset.g, ii: +b.dataset.i });
  // 구역을 옮기거나 지우거나 복제할 때는 그 안의 흐름 블록도 함께 다룬다
  function runEnd(arr, i) {
    if (arr[i]?.type !== 'band') return i + 1;
    let j = i + 1;
    while (j < arr.length && arr[j].type !== 'band' && !BLOCKS[arr[j].type]?.full) j++;
    return j;
  }

  const actions = {
    'toggle-edit'() {
      if (editing) { editing = false; render(); return; }
      withEditor(() => {
        editing = true; render();
        if (!sessionStorage.getItem('moriverse.hint3')) {
          sessionStorage.setItem('moriverse.hint3', '1');
          toast('글자를 눌러 고치고, "+ 블록 추가"로 원하는 블록을 넣습니다. ⠿ 손잡이로 순서를 바꾸고 Ctrl+S로 저장합니다');
        }
      });
    },
    'login-cancel'() { afterLogin = null; $('#login').close(); },
    login() { openLogin(''); },
    signup() { openLogin('', null, 'up'); },
    profile() {
      const f = $('#nick-form');
      f.nick.value = me?.nickname || '';
      $('#nick-role').textContent = `등급: ${ROLE_NAME[me?.role] || '회원'}`;
      $('#nick-error').hidden = true;
      $('#nick-dlg').showModal();
    },
    'dlg-close'(b) { b.closest('dialog').close(); },
    members() { $('#members-dlg').showModal(); loadMembers(); },
    async logout() {
      if (dirty && !confirm('저장하지 않은 변경이 있습니다. 저장하지 않고 로그아웃할까요?\n(취소를 누르면 그대로 남아 저장할 수 있습니다)')) return;
      await api.signOut();
      me = null;
      editing = false;
      if (dirty) { // 저장하지 않은 변경은 버리고 마지막으로 저장된 내용으로 돌아간다
        world = cached() || clone(SEED);
        dirty = false;
        undoStack.length = 0;
        route = parseRoute();
      }
      render();
      toast('로그아웃했습니다');
    },
    save() { saveWorld(); },
    'nav-toggle'(b) { b.setAttribute('aria-expanded', $('.bar').classList.toggle('open')); },
    undo() {
      if (!undoStack.length) return;
      world = JSON.parse(undoStack.pop());
      route = parseRoute();
      touch(); render();
      if (!settings.hidden) renderSettings();
      $('#toast').hidden = true;
    },
    export() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(world, null, 2)], { type: 'application/json' }));
      a.download = `${world.meta.title || '세계관'}-세계관.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    import() { $('#import-file').click(); },
    reset() {
      if (!confirm('모든 메뉴와 블록을 처음 템플릿으로 되돌릴까요?\n저장을 누르기 전까지는 되돌리기로 취소할 수 있습니다')) return;
      mutate(() => { world = clone(SEED); });
      location.hash = '#/';
      toast('처음 템플릿으로 되돌렸습니다. 저장을 눌러야 반영됩니다', true);
    },
    settings() { renderSettings(); settings.hidden = !settings.hidden; },
    'settings-close'() { settings.hidden = true; },
    'theme-reset'() { mutate(() => { world.meta.theme = {}; }); renderSettings(); },
    'page-add'(b) {
      const kind = b.dataset.kind;
      const blocks = kind === 'cast' ? [makeBlock('cast')]
        : kind === 'doc' ? [{ ...makeBlock('band'), title: '첫 구역' }, makeBlock('text')] : [];
      const page = { id: uid(), title: kind === 'cast' ? '새 인물 메뉴' : '새 메뉴', lead: '', blocks };
      undoStack.push(JSON.stringify(world));
      world.pages.push(page);
      touch();
      location.hash = `#/${page.id}`;
    },
    'page-move'(b) { mutate(() => { route.pi = move(world.pages, +b.dataset.p, +b.dataset.dir); }); },
    'page-dup'(b) {
      const src = world.pages[+b.dataset.p];
      const copy = { ...reId(clone(src)), title: `${src.title} 사본` };
      undoStack.push(JSON.stringify(world));
      world.pages.splice(+b.dataset.p + 1, 0, copy);
      touch();
      location.hash = `#/${copy.id}`;
    },
    'page-del'(b) {
      const name = world.pages[+b.dataset.p].title || '메뉴';
      mutate(() => { world.pages.splice(+b.dataset.p, 1); route.pi = -1; });
      history.replaceState(null, '', '#/');
      scrollTo(0, 0);
      toast(`'${name}' 메뉴를 삭제했습니다`, true);
    },
    'blk-menu'(b) { blockpop.hidden || bm.at !== +b.dataset.at || bm.path !== b.dataset.path ? openBlockMenu(b) : closeBlockMenu(); },
    'blk-dup'(b) {
      const arr = getPath(b.dataset.path), i = +b.dataset.i, end = runEnd(arr, i);
      mutate(() => { arr.splice(end, 0, ...reId(clone(arr.slice(i, end)))); });
    },
    'blk-del'(b) {
      const arr = getPath(b.dataset.path), i = +b.dataset.i, blk = arr[i];
      const name = BLOCKS[blk.type]?.name || '블록';
      // 구역을 지우면 그 안의 블록은 앞 구역으로 넘어간다 (내용은 지우지 않는다)
      mutate(() => { arr.splice(i, 1); });
      toast(`${name} 블록을 삭제했습니다${blk.type === 'band' ? '. 안에 있던 블록은 남아 있습니다' : ''}`, true);
    },
    'arr-add'(b) {
      const arr = getPath(b.dataset.path), kind = b.dataset.kind;
      const blank = { tier: blankTier, node: () => ({ title: '', sub: '', link: '', mark: false }), item: blankItem,
        fact: () => ({ k: '', v: '' }), group: () => ({ id: uid(), title: '', items: [] }),
        rnode: () => ({ id: uid(), name: '', sub: '', symbol: '', color: '#5546A3', image: '', x: 440 + Math.round(Math.random() * 120), y: 280 + Math.round(Math.random() * 80) }),
        redge: () => { const ns = getPath(b.dataset.path.replace(/\.edges$/, '.nodes')); return { id: uid(), from: ns[0]?.id || '', to: ns[1]?.id || '', label: '' }; } }[kind]();
      const field = kind === 'fact' ? 'k' : 'title';
      mutate(() => { arr.push(blank); }, `${b.dataset.path}.${arr.length}.${field}`);
    },
    'arr-dup'(b) {
      const arr = getPath(b.dataset.path), i = +b.dataset.i;
      mutate(() => { arr.splice(i + 1, 0, reId(clone(arr[i]))); });
    },
    'arr-del'(b) {
      const arr = getPath(b.dataset.path), name = txt(arr[+b.dataset.i]?.title) || '항목';
      mutate(() => { arr.splice(+b.dataset.i, 1); });
      toast(`'${name}' 을(를) 삭제했습니다`, true);
    },
    'image-clear'(b) { mutate(() => setPath(b.dataset.path, '')); },
    'rel-focus'(b) { // 보는 사람만의 선택이라 저장하지 않는다
      ui.relFocus = ui.relFocus || {};
      const cur = relFocus(getBlockById(b.dataset.bid) || {});
      ui.relFocus[b.dataset.bid] = cur === b.dataset.nid ? null : b.dataset.nid;
      render();
    },
    'rel-label-auto'(b) { mutate(() => { const e = getPath(b.dataset.path); delete e.lx; delete e.ly; }); },
    'rel-node-del'(b) { // 인물을 지우면 그 인물에 걸린 관계도 함께 지운다
      const blk = getPath(b.dataset.path), n = blk.nodes[+b.dataset.i];
      mutate(() => {
        blk.nodes.splice(+b.dataset.i, 1);
        blk.edges = (blk.edges || []).filter(e => e.from !== n.id && e.to !== n.id);
      });
      toast(`'${n.name || '인물'}' 과(와) 그 관계를 삭제했습니다`, true);
    },
    'char-add'(b) {
      const { blk, gi } = castAt(b);
      mutate(() => {
        if (!blk.groups.length) blk.groups.push({ id: uid(), title: '', items: [] });
        const g = blk.groups[gi] || blk.groups[0];
        g.items.push(blankChar());
        ui.pick[blk.id] = { gi: blk.groups.indexOf(g), ii: g.items.length - 1 };
      });
      $('.profile-name')?.focus();
    },
    'char-pick'(b) {
      const { blk, gi, ii } = castAt(b);
      ui.pick[blk.id] = { gi, ii };
      render();
      $(`.cast-pick[data-b="${b.dataset.b}"][data-g="${gi}"][data-i="${ii}"]`)?.focus();
    },
    'char-move'(b) {
      const { blk, gi, ii } = castAt(b);
      mutate(() => { ui.pick[blk.id] = { gi, ii: move(blk.groups[gi].items, ii, +b.dataset.dir) }; });
    },
    'char-dup'(b) {
      const { blk, gi, ii } = castAt(b), items = blk.groups[gi].items;
      mutate(() => {
        items.splice(ii + 1, 0, { ...clone(items[ii]), title: `${items[ii].title} 사본` });
        ui.pick[blk.id] = { gi, ii: ii + 1 };
      });
    },
    'char-del'(b) {
      const { blk, gi, ii } = castAt(b);
      const name = blk.groups[gi].items[ii].title || '인물';
      mutate(() => {
        blk.groups[gi].items.splice(ii, 1);
        ui.pick[blk.id] = { gi, ii: Math.max(0, ii - 1) };
      });
      toast(`'${name}' 을(를) 삭제했습니다`, true);
    }
  };

  // ── 끌어서 옮기기 ─────────────────────────
  // from/to 는 배열 경로, at 은 "이 자리 앞에 넣는다"는 뜻. 구역은 안의 블록과 함께 옮긴다.
  function moveTo(fromPath, fi, toPath, at, group) {
    const src = getPath(fromPath), dst = getPath(toPath);
    if (!Array.isArray(src) || !Array.isArray(dst) || !src[fi]) return null;
    const n = group === 'blk' && fromPath === toPath ? runEnd(src, fi) - fi : 1;
    if (fromPath === toPath && at >= fi && at <= fi + n) return null; // 제자리이거나 자기 안
    let k = at;
    mutate(() => {
      const curId = world.pages[route.pi]?.id;
      const run = src.splice(fi, n);
      if (fromPath === toPath && at > fi) k -= n;
      dst.splice(k, 0, ...run);
      if (group === 'char') { // ...blocks.N.groups.G.items
        const parts = toPath.split('.');
        const blk = getPath(parts.slice(0, -3).join('.'));
        if (blk) ui.pick[blk.id] = { gi: +parts[parts.length - 2], ii: k };
      }
      if (group === 'grp') { const blk = getPath(toPath.split('.').slice(0, -1).join('.')); if (blk) delete ui.pick[blk.id]; }
      if (group === 'page') route.pi = world.pages.findIndex(p => p.id === curId);
    });
    return k;
  }

  let drag = null, eatClick = false;
  const line = document.createElement('div');
  line.className = 'drop-line';
  line.hidden = true;
  document.body.append(line);

  function dropTarget(x, y) {
    const g = drag.el.dataset.dg;
    const hit = document.elementFromPoint(x, y);
    if (!hit) return null;
    const c = hit.closest(`[data-drag][data-dg="${g}"]`);
    if (c && c !== drag.el && !drag.el.contains(c)) {
      const r = c.getBoundingClientRect();
      const row = [...c.parentElement.children].some(s => s !== c && s.matches('[data-drag]')
        && Math.abs(s.getBoundingClientRect().top - r.top) < 4);
      const before = row ? x < r.left + r.width / 2 : y < r.top + r.height / 2;
      return {
        path: c.dataset.drag, at: before ? +c.dataset.di : (c.dataset.end ? +c.dataset.end : +c.dataset.di + 1),
        box: row ? { left: (before ? r.left : r.right) - 2, top: r.top, width: 3, height: r.height }
                 : { left: r.left, top: (before ? r.top : r.bottom) - 2, width: r.width, height: 3 }
      };
    }
    const box = hit.closest(`[data-drop][data-dg="${g}"]`);
    if (box && !drag.el.contains(box)) {
      const r = box.getBoundingClientRect();
      return { path: box.dataset.drop, at: getPath(box.dataset.drop).length, box: { left: r.left, top: r.bottom - 2, width: r.width, height: 3 } };
    }
    return null;
  }
  function endDrag() {
    if (!drag) return;
    drag.el.classList.remove('dragging');
    document.body.classList.remove('is-dragging');
    line.hidden = true;
    clearInterval(drag.scroll);
    drag = null;
  }
  document.addEventListener('pointerdown', e => {
    if (!editing || e.button !== 0) return;
    const g = e.target.closest('[data-grip]');
    const el = g ? g.closest('[data-drag]') : e.target.closest('[data-drag-self]');
    if (!el || (!g && e.pointerType === 'touch')) return; // 손가락은 손잡이로만 끈다 (화면 넘기기와 겹치지 않게)
    if (g) e.preventDefault();
    drag = { el, x0: e.clientX, y0: e.clientY, on: false, target: null, vy: 0 };
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      drag.on = true;
      drag.el.classList.add('dragging');
      document.body.classList.add('is-dragging');
      drag.scroll = setInterval(() => { if (drag?.vy) scrollBy(0, drag.vy); }, 16);
    }
    e.preventDefault();
    drag.vy = e.clientY < 120 ? -14 : e.clientY > innerHeight - 72 ? 14 : 0;
    drag.target = dropTarget(e.clientX, e.clientY);
    line.hidden = !drag.target;
    if (drag.target) Object.assign(line.style, Object.fromEntries(Object.entries(drag.target.box).map(([k, v]) => [k, `${v}px`])));
  }, { passive: false });
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    const { on, target, el } = drag;
    endDrag();
    if (!on) return;
    eatClick = true;
    setTimeout(() => { eatClick = false; }, 0);
    if (target) moveTo(el.dataset.drag, +el.dataset.di, target.path, target.at, el.dataset.dg);
  });
  document.addEventListener('pointercancel', endDrag);
  document.addEventListener('dragstart', e => { if (editing && e.target.closest?.('[data-drag]')) e.preventDefault(); });
  addEventListener('blur', endDrag);

  // 손잡이에 초점이 있을 때 화살표 키로 한 칸씩 옮긴다
  document.addEventListener('keydown', e => {
    const g = e.target.closest?.('[data-grip]');
    if (!g || !editing) return;
    const dir = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const el = g.closest('[data-drag]'), path = el.dataset.drag, i = +el.dataset.di, dg = el.dataset.dg;
    let at = dir > 0 ? i + 2 : i - 1;
    if (dg === 'blk') { // 블록은 앞뒤 블록(구역이면 구역 전체)을 건너뛴다
      const arr = getPath(path), end = runEnd(arr, i);
      if (dir > 0) at = end < arr.length ? runEnd(arr, end) : arr.length + 1;
      else { let p = i - 1; while (p > 0 && arr[p].type !== 'band' && arr[i].type === 'band' && !BLOCKS[arr[p].type]?.full) p--; at = p; }
    }
    if (at < 0) return;
    const k = moveTo(path, i, path, at, dg);
    if (k !== null) $(`[data-drag="${path}"][data-di="${k}"] [data-grip]`)?.focus();
  });

  document.addEventListener('keydown', e => { // 관계도 인물은 키보드로도 고른다
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.rel-node[data-act]')) { e.preventDefault(); e.target.click(); }
  });
  // 관계도: 판 위의 인물을 끌어서 자리를 옮긴다
  let rel = null;
  document.addEventListener('pointerdown', e => {
    if (!editing || e.button !== 0) return;
    const lab = e.target.closest('.rel-label[data-edge]');
    const el = lab || e.target.closest('.rel-node[data-rel]');
    if (!el) return;
    e.preventDefault();
    const board = el.closest('.rel-board'), blk = getPath(board.dataset.relb);
    rel = { el, board, blk, snap: JSON.stringify(world), moved: false,
      ...(lab ? { edge: blk.edges[+lab.dataset.edge] } : { node: getPath(el.dataset.rel) }) };
    el.classList.add('moving');
  });
  document.addEventListener('pointermove', e => {
    if (!rel) return;
    const r = rel.board.getBoundingClientRect();
    if (rel.edge) { // 감정 글: 곡선 가운데에서 얼마나 떨어졌는지로 저장해 인물을 옮겨도 따라간다
      const g = relGeo(rel.blk, rel.edge);
      if (!g) return;
      rel.edge.lx = Math.round((e.clientX - r.left) / r.width * REL_W - g.mid[0]);
      rel.edge.ly = Math.round((e.clientY - r.top) / r.height * REL_H - g.mid[1]);
      rel.board.querySelector('.rel-lines').outerHTML = relSvg(rel.blk);
      rel.moved = true;
      return;
    }
    rel.node.x = Math.round(Math.min(REL_W - 60, Math.max(60, (e.clientX - r.left) / r.width * REL_W)));
    rel.node.y = Math.round(Math.min(REL_H - 60, Math.max(60, (e.clientY - r.top) / r.height * REL_H)));
    rel.el.style.left = `${(rel.node.x / REL_W * 100).toFixed(2)}%`;
    rel.el.style.top = `${(rel.node.y / REL_H * 100).toFixed(2)}%`;
    rel.board.querySelector('.rel-lines').outerHTML = relSvg(rel.blk);
    rel.moved = true;
  });
  const relEnd = () => {
    if (!rel) return;
    rel.el?.classList.remove('moving');
    if (rel.moved) { undoStack.push(rel.snap); if (undoStack.length > 40) undoStack.shift(); touch(); if (rel.edge) render(); }
    rel = null;
  };
  document.addEventListener('pointerup', relEnd);
  document.addEventListener('pointercancel', relEnd);

  // Ctrl+S 저장, 글을 고치는 중이 아닐 때 Ctrl+Z 되돌리기
  document.addEventListener('keydown', e => {
    if (!editing || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); if (dirty) saveWorld(); }
    else if (k === 'z' && !e.shiftKey && !e.target.closest?.('[contenteditable], input, textarea, select')) {
      e.preventDefault(); actions.undo();
    }
  });

  document.addEventListener('click', e => {
    if (eatClick) { e.preventDefault(); e.stopPropagation(); eatClick = false; }
  }, true);
  document.addEventListener('click', e => {
    $$('.editbar-menu[open]').forEach(m => { if (!m.contains(e.target) || e.target.closest('[data-act]')) m.open = false; });
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled) actions[b.dataset.act]?.(b);
  });

  boot();
})();
