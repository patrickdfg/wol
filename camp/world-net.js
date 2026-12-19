// 월드 안의 실시간 멀티플레이 방 클라이언트.
// - WebSocket(codemaru.kr/api/camp/room)으로 다른 사람 위치(10Hz)·채팅·미션 현황을 주고받는다.
// - 화면 오른쪽 아래에 '미션' 패널과 '함께 대화' 패널을 그리고, 완주 소식은 화면 위 띠(토스트)로 알린다.
// - 3D 아바타 말풍선은 hooks.onBubble 로 world-actors 에 넘긴다.
import { campRoomUrl } from './config.js';
import { sanitizeItems, sanitizeGender } from './camp-looks.js';
import { unlockSfx, playStartBeep, playFinishFanfare } from './world-sfx.js';
import { guideForPlace, toggleGuideAudio, onGuideAudioChange, stopGuideAudio } from './guide-audio.js';

const CHAT_MAX = 200;
const CHAT_HISTORY_MAX = 30;

const fmtSec = ms => (Math.max(0, Number(ms) || 0) / 1000).toFixed(1);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const normalizeCollected = c => ({
  stars: Array.isArray(c?.stars) ? c.stars.filter(v => typeof v === 'string') : [],
  golds: Array.isArray(c?.golds) ? c.golds.filter(v => typeof v === 'string') : []
});
const emptyGame = () => ({
  score: 0, unlockedItems: [], collected: { stars: [], golds: [] }, stamps: [],
  stars: [], goldens: [], quizzes: [], unlockScores: {}, points: { star: 5, gold: 25, quiz: 20 }, radius: 6
});

function node(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}

export function createCampRoom({ token, name, look = '', items = [], gender = 'boy', session = '', hooks = {} }) {
  const state = {
    id: null, name: name || '', look: look || '', gender: sanitizeGender(gender), items: sanitizeItems(items), session: session || '',
    missions: [], progress: {}, chat: [], players: new Map(),
    online: 0, ws: null, closed: false, retry: 0, reconnectTimer: null,
    serverAt: 0, perfAt: 0, selected: null, error: '', errorUntil: 0, chatOpen: false,
    game: emptyGame()
  };
  const serverNow = () => state.serverAt + (performance.now() - state.perfAt);
  const myPos = () => (hooks.getPosition ? hooks.getPosition() : { x: 0, z: 0, rot: 0, anim: 0 });
  const peerList = () => [...state.players.values()];

  // ── DOM ──
  const dock = node('div', 'camp-dock');
  dock.id = 'camp-dock';

  // 미션·대화 패널은 처음에는 모두 닫아 두고 상단 메뉴 알약(대화·미션)으로 연다.
  // 미션은 가운데 모달 카드(색 헤더 + 빨간 X), 대화는 왼쪽 위 알약 밑에 뜨는 작은 창.
  const missionCard = node('section', 'dock-card mission-card hud-panel modal');
  missionCard.hidden = true;
  missionCard.setAttribute('role', 'dialog');
  missionCard.setAttribute('aria-label', '미션');
  const missionHead = node('header', 'modal-head head-missions');
  const missionTitle = node('h2', null, '🏁 미션');
  const missionClose = node('button', 'modal-x', '✕');
  missionClose.type = 'button';
  missionClose.setAttribute('aria-label', '미션 닫기');
  missionClose.onclick = () => hooks.onClose?.('missions');
  missionHead.append(missionTitle, missionClose);
  const missionBody = node('div', 'dock-body modal-body');
  const missionTabs = node('div', 'mission-tabs');
  missionTabs.setAttribute('role', 'tablist');
  const missionName = node('strong', 'mission-name');
  const missionDesc = node('p', 'mission-desc');
  const missionRule = node('p', 'mission-rule');
  const guideRow = node('div', 'mission-guide');
  guideRow.id = 'mission-guide';
  const missionStatusRow = node('div', 'mission-status-row');
  const missionStatus = node('span', 'mission-status');
  const missionStart = node('button', 'mission-start', '출발');
  missionStart.type = 'button';
  missionStart.id = 'mission-start';
  missionStatusRow.append(missionStatus, missionStart);
  const missionNow = node('div', 'mission-now');
  const missionFinishers = node('ol', 'mission-finishers');
  const topTitle = node('h3', null, '최고 기록');
  const missionTop = node('ol', 'mission-top');
  const scoreTitle = node('h3', null, '점수판');
  const missionScores = node('ol', 'mission-scores');
  missionTabs.id = 'mission-tabs'; missionName.id = 'mission-name'; missionDesc.id = 'mission-desc'; missionRule.id = 'mission-rule';
  missionStatus.id = 'mission-status'; missionNow.id = 'mission-now';
  missionFinishers.id = 'mission-finishers'; missionTop.id = 'mission-top'; missionScores.id = 'mission-scores';
  missionBody.append(missionTabs, missionName, missionDesc, missionRule, guideRow, missionStatusRow, missionNow,
    node('h3', null, '이번 판 도착 순서'), missionFinishers, topTitle, missionTop, scoreTitle, missionScores);
  missionCard.append(missionHead, missionBody);

  const chatCard = node('section', 'dock-card chat-card hud-panel chat-panel');
  chatCard.hidden = true;
  const chatHead = node('header', 'chat-head');
  const chatTitle = node('h2', null, '💬 함께 대화');
  const chatUnread = node('span', 'chat-unread');
  chatUnread.hidden = true;
  const chatClose = node('button', 'panel-close', '✕');
  chatClose.type = 'button';
  chatClose.setAttribute('aria-label', '대화 닫기');
  chatClose.onclick = () => hooks.onClose?.('chat');
  chatHead.append(chatTitle, chatUnread, chatClose);
  const chatBody = node('div', 'dock-body');
  chatBody.id = 'chat-body';
  const chatList = node('ul', 'chat-list');
  chatList.id = 'chat-list';
  chatList.setAttribute('aria-live', 'polite');
  const chatForm = node('form', 'chat-form');
  chatForm.id = 'chat-form';
  const chatInput = node('input', 'chat-input');
  chatInput.id = 'chat-input';
  chatInput.type = 'text';
  chatInput.maxLength = CHAT_MAX;
  chatInput.placeholder = '메시지를 입력하세요';
  chatInput.autocomplete = 'off';
  chatInput.setAttribute('aria-label', '채팅 메시지');
  const chatSend = node('button', 'chat-send', '보내기');
  chatSend.type = 'submit';
  chatSend.id = 'chat-send';
  chatForm.append(chatInput, chatSend);
  const chatNote = node('small', 'chat-note');
  chatNote.id = 'chat-note';
  chatBody.append(chatList, chatForm, chatNote);
  chatCard.append(chatHead, chatBody);
  chatHead.classList.add('chat-drag');
  chatHead.title = '끌어서 옮길 수 있어요';

  // 대화창 끌어 옮기기(마우스·터치). 위치는 localStorage 에 기억한다. 좁은 휴대전화에서는 고정 배치.
  const CHAT_POS_KEY = 'ss-camp.chatPos.v1';
  const canDragChat = () => window.innerWidth >= 700;
  function clampChat(left, top) {
    const w = chatCard.offsetWidth || 280, h = chatCard.offsetHeight || 200;
    return { left: Math.max(4, Math.min(window.innerWidth - w - 4, left)), top: Math.max(4, Math.min(window.innerHeight - h - 4, top)) };
  }
  function placeChat(left, top) {
    const pos = clampChat(left, top);
    chatCard.style.left = pos.left + 'px'; chatCard.style.top = pos.top + 'px';
    chatCard.style.right = 'auto'; chatCard.style.bottom = 'auto';
    return pos;
  }
  function clearChatPos() {
    chatCard.style.left = ''; chatCard.style.top = ''; chatCard.style.right = ''; chatCard.style.bottom = '';
  }
  function restoreChatPos() {
    if (!canDragChat()) { clearChatPos(); return; }
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_POS_KEY) || 'null');
      if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) placeChat(saved.left, saved.top);
    } catch { /* ignore */ }
  }
  let chatDrag = null;
  chatHead.addEventListener('pointerdown', ev => {
    if (ev.button !== undefined && ev.button !== 0) return;
    if (ev.target.closest('button')) return;
    if (!canDragChat() || getComputedStyle(chatCard).position !== 'absolute') return;
    const rect = chatCard.getBoundingClientRect();
    chatDrag = { id: ev.pointerId, dx: ev.clientX - rect.left, dy: ev.clientY - rect.top };
    try { chatHead.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    chatCard.classList.add('dragging');
    ev.preventDefault();
  });
  chatHead.addEventListener('pointermove', ev => {
    if (!chatDrag || ev.pointerId !== chatDrag.id) return;
    placeChat(ev.clientX - chatDrag.dx, ev.clientY - chatDrag.dy);
  });
  function endChatDrag(ev) {
    if (!chatDrag || (ev && ev.pointerId !== chatDrag.id)) return;
    chatDrag = null;
    chatCard.classList.remove('dragging');
    try {
      const rect = chatCard.getBoundingClientRect();
      localStorage.setItem(CHAT_POS_KEY, JSON.stringify({ left: Math.round(rect.left), top: Math.round(rect.top) }));
    } catch { /* ignore */ }
  }
  chatHead.addEventListener('pointerup', endChatDrag);
  chatHead.addEventListener('pointercancel', endChatDrag);
  window.addEventListener('resize', () => {
    if (!canDragChat()) { clearChatPos(); return; }
    if (getComputedStyle(chatCard).position !== 'absolute' || !chatCard.style.left) return;
    placeChat(parseFloat(chatCard.style.left) || 0, parseFloat(chatCard.style.top) || 0);
  });

  dock.append(missionCard, chatCard);
  const toast = node('div', 'net-toast');
  toast.id = 'net-toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  (document.getElementById('stage') || document.body).append(dock, toast);

  let unread = 0;
  let toastTimer = null;

  function setChatOpen(open) {
    open = !!open;
    state.chatOpen = open;
    chatCard.hidden = !open;
    if (open) {
      unread = 0; chatUnread.hidden = true; chatUnread.textContent = ''; hooks.onUnread?.(0);
      restoreChatPos();
      scrollChat();
    }
  }
  function setMissionOpen(open) {
    open = !!open;
    missionCard.hidden = !open;
    if (open) renderMission(true);
  }
  function scrollChat() { chatList.scrollTop = chatList.scrollHeight; }

  chatForm.addEventListener('submit', ev => {
    ev.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    if (!state.ws || state.ws.readyState !== 1) { chatNote.textContent = '연결을 기다리고 있어요.'; return; }
    state.ws.send(JSON.stringify({ t: 'chat', text }));
    chatInput.value = '';
    chatInput.focus();
  });

  missionStart.addEventListener('click', () => {
    unlockSfx(); // 사용자 클릭에서 오디오를 풀어 둔다(출발·완주 효과음)
    if (!state.selected || !state.ws || state.ws.readyState !== 1) return;
    state.ws.send(JSON.stringify({ t: 'mission', op: 'start', missionId: state.selected }));
  });

  function renderChat() {
    chatList.replaceChildren(...state.chat.map(m => {
      const li = node('li', m.id === state.id ? 'mine' : '');
      const who = node('strong', null, m.name);
      const text = node('span', null, m.text);
      li.append(who, text);
      return li;
    }));
    scrollChat();
  }

  function missionById(id) { return state.missions.find(m => m.id === id) || null; }
  function selectedMission() { return missionById(state.selected) || state.missions[0] || null; }

  function renderTabs() {
    missionTabs.replaceChildren(...state.missions.map(m => {
      const b = node('button', 'mission-tab' + (m.id === state.selected ? ' active' : ''));
      b.type = 'button';
      b.dataset.mission = m.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(m.id === state.selected));
      b.append(node('small', null, '미션 ' + m.order), node('span', null, m.title));
      b.onclick = () => { state.selected = m.id; state.error = ''; renderMission(true); hooks.onActiveMission?.(m.id); };
      return b;
    }));
  }

  function aggregateScores() {
    const rows = new Map();
    for (const m of state.missions) {
      const p = state.progress[m.id];
      for (const s of p?.scores || []) {
        const cur = rows.get(s.name) || { name: s.name, points: 0, finishes: 0, bestMs: null };
        cur.points += s.points; cur.finishes += s.finishes;
        if (s.bestMs != null) cur.bestMs = cur.bestMs == null ? s.bestMs : Math.min(cur.bestMs, s.bestMs);
        rows.set(s.name, cur);
      }
    }
    return [...rows.values()].sort((a, b) => b.points - a.points || (a.bestMs ?? 1e12) - (b.bestMs ?? 1e12) || a.name.localeCompare(b.name));
  }

  // 미션 패널 그리기. 매 200ms 타이머에서도 불리므로 바뀌는 값만 갱신한다.
  // 미션의 출발·도착 지명 '안내 듣기' 버튼(성령말씀 돌 안내 음성). 음성이 없는 곳은 없다고 표시한다.
  let lastGuideKey = '', playingPlace = null;
  function syncGuideButtons() {
    for (const b of guideRow.querySelectorAll('button.guide-audio-btn')) {
      const placeId = b.dataset.place;
      const g = guideForPlace(placeId);
      const on = playingPlace === placeId;
      b.textContent = (on ? '⏹ ' : '🎧 ') + (g?.place || '') + ' 안내 ' + (on ? '멈추기' : '듣기');
      b.classList.toggle('playing', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  onGuideAudioChange(key => { playingPlace = key; syncGuideButtons(); });
  function renderGuide(m) {
    const key = m.id;
    if (lastGuideKey === key) return;
    lastGuideKey = key;
    guideRow.replaceChildren();
    const seen = new Set();
    for (const end of [m.goal, m.start]) {
      const placeId = end?.placeId;
      if (!placeId || seen.has(placeId)) continue;
      seen.add(placeId);
      const g = guideForPlace(placeId);
      if (!g) continue;
      if (g.url) {
        const b = node('button', 'guide-audio-btn');
        b.type = 'button'; b.dataset.place = placeId;
        b.onclick = () => { unlockSfx(); toggleGuideAudio(placeId); };
        guideRow.append(b);
      } else {
        const s = node('small', 'guide-none', '🔇 ' + g.place + ' 안내 음성 없음');
        s.title = g.note || '';
        guideRow.append(s);
      }
    }
    syncGuideButtons();
  }

  function renderMission(rebuild = false) {
    const m = selectedMission();
    if (!m) {
      missionName.textContent = state.id ? '미션을 불러오는 중…' : '방에 연결하는 중…';
      missionDesc.textContent = ''; missionRule.textContent = '';
      missionStart.disabled = true; missionStart.textContent = '출발';
      if (rebuild) { missionTabs.replaceChildren(); missionNow.replaceChildren(); missionFinishers.replaceChildren(); missionTop.replaceChildren(); missionScores.replaceChildren(); }
      return;
    }
    if (rebuild) renderTabs();
    const p = state.progress[m.id] || { roundNo: 1, finishers: [], racing: [], scores: [], top: [] };
    missionName.textContent = '미션 ' + m.order + ' · ' + m.title;
    missionDesc.textContent = m.description;
    missionDesc.title = m.description;
    renderGuide(m);
    missionRule.textContent = '1위 ' + m.points[0] + '점 · 2위 ' + m.points[1] + '점 · 3위 ' + m.points[2] + '점 · 그 밖에 완주한 사람 모두 ' + m.finishPoints + '점';
    const me = state.id;
    const racingMe = (p.racing || []).find(r => r.id === me);
    const finisherMe = (p.finishers || []).slice().reverse().find(f => f.id === me);
    const pos = myPos();
    const dStart = Math.hypot(pos.x - m.start.x, pos.z - m.start.z);
    const inZone = dStart <= m.start.radius;
    const connected = !!state.ws && state.ws.readyState === 1;

    let status;
    if (!connected) status = '방에 연결하는 중…';
    else if (racingMe) status = '달리는 중! ' + m.goal.label + '까지 ' + fmtSec(serverNow() - racingMe.startMs) + '초';
    else if (finisherMe) status = '완주! ' + finisherMe.place + '위 · ' + fmtSec(finisherMe.timeMs) + '초 (+' + finisherMe.points + '점)';
    else if (inZone) status = m.start.label + '에 있어요. 출발 버튼을 누르세요!';
    else status = m.start.label + ' 근처(반경 ' + m.start.radius + 'm)에서 출발할 수 있어요.';
    if (state.error && performance.now() < state.errorUntil) status = state.error;
    missionStatus.textContent = status;
    missionStatus.classList.toggle('ready', !racingMe && !finisherMe && inZone && connected);
    missionStatus.classList.toggle('error', !!state.error && performance.now() < state.errorUntil);

    missionStart.disabled = !connected || !!racingMe || !inZone || !!state.error && performance.now() < state.errorUntil;
    missionStart.textContent = racingMe ? '달리는 중…' : finisherMe ? '다시 출발' : '출발';

    // 지금 달리는 사람들(경과 시간은 서버 시계로 센다)
    const nowTxt = (p.racing || []).slice().sort((a, b) => a.startMs - b.startMs).map(r => {
      const item = node('span', 'racer' + (r.id === me ? ' mine' : ''));
      item.append(node('strong', null, r.name), document.createTextNode(' · ' + fmtSec(serverNow() - r.startMs) + '초'));
      return item;
    });
    missionNow.replaceChildren(...(nowTxt.length ? nowTxt : [node('small', 'muted', '지금 달리는 사람이 없어요.')]));

    if (rebuild === 'finishers' || rebuild === true) {
      missionFinishers.replaceChildren(...((p.finishers || []).length
        ? (p.finishers || []).map(f => {
          const li = node('li', f.id === me ? 'mine' : '');
          const medal = ['🥇', '🥈', '🥉'][f.place - 1] || (f.place + '위');
          li.append(node('strong', null, (f.place <= 3 ? medal + ' ' : medal + ' ') + f.name),
            node('span', null, fmtSec(f.timeMs) + '초 +' + f.points + '점'));
          return li;
        })
        : [node('li', 'muted', '이번 판에는 아직 완주한 사람이 없어요.')]));
      missionTop.replaceChildren(...((p.top || []).length
        ? (p.top || []).map((t, i) => {
          const li = node('li');
          li.append(node('strong', null, (i + 1) + '. ' + t.name), node('span', null, fmtSec(t.bestMs) + '초'));
          return li;
        })
        : [node('li', 'muted', '아직 기록이 없어요.')]));
      missionScores.replaceChildren(...(aggregateScores().slice(0, 10).length
        ? aggregateScores().slice(0, 10).map((s, i) => {
          const li = node('li');
          li.append(node('strong', null, (i + 1) + '. ' + s.name),
            node('span', null, s.points + '점 · ' + s.finishes + '회' + (s.bestMs != null ? ' · 최고 ' + fmtSec(s.bestMs) + '초' : '')));
          return li;
        })
        : [node('li', 'muted', '아직 점수가 없어요.')]));
    }
  }

  function showToast(text, ms = 6000, kind = '') {
    if (!text) return;
    toast.textContent = text;
    toast.hidden = false;
    toast.classList.remove('show', 'score', 'unlock');
    if (kind) toast.classList.add(kind);
    void toast.offsetWidth; // 애니메이션 다시 시작
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; toast.classList.remove('show'); }, ms);
  }

  // ── 메시지 처리 ──
  function handle(msg) {
    if (!msg || typeof msg.t !== 'string') return;
    if (Number.isFinite(msg.now)) { state.serverAt = msg.now; state.perfAt = performance.now(); }
    switch (msg.t) {
      case 'welcome': {
        state.id = msg.id; state.name = msg.name || state.name;
        if (msg.gender) state.gender = sanitizeGender(msg.gender);
        state.missions = Array.isArray(msg.missions) ? msg.missions : [];
        state.progress = msg.progress || {};
        state.chat = Array.isArray(msg.chat) ? msg.chat.slice(-CHAT_HISTORY_MAX) : [];
        state.online = msg.online || 1;
        state.players.clear();
        for (const p of msg.players || []) state.players.set(p.id, p);
        if (!state.selected) state.selected = state.missions[0]?.id || null;
        hooks.onPeers?.(peerList());
        hooks.onOnline?.(state.online);
        hooks.onMissions?.(state.missions);
        hooks.onActiveMission?.(state.selected);
        renderChat(); renderMission(true);
        // 게임 요소 4종의 자료와 내 기록(점수·열린 장식·모은 별·도장)은 welcome 과 함께 온다.
        state.game = {
          score: Number(msg.score) || 0,
          unlockedItems: Array.isArray(msg.unlockedItems) ? msg.unlockedItems.slice() : [],
          collected: normalizeCollected(msg.collected),
          stamps: Array.isArray(msg.stamps) ? msg.stamps.filter(v => typeof v === 'string') : [],
          stars: Array.isArray(msg.stars) ? msg.stars : [],
          goldens: Array.isArray(msg.goldens) ? msg.goldens : [],
          quizzes: Array.isArray(msg.quizzes) ? msg.quizzes : [],
          unlockScores: msg.unlockScores && typeof msg.unlockScores === 'object' ? { ...msg.unlockScores } : {},
          points: msg.points && typeof msg.points === 'object' ? { ...msg.points } : { star: 5, gold: 25, quiz: 20 },
          radius: Number(msg.radius) || 6
        };
        hooks.onGame?.(state.game, { type: 'welcome', items: Array.isArray(msg.items) ? msg.items : [] });
        break;
      }
      case 'join':
        if (msg.player) {
          state.players.set(msg.player.id, msg.player);
          if (Number.isFinite(msg.online)) state.online = msg.online;
          hooks.onPeers?.(peerList()); hooks.onOnline?.(state.online);
          showToast(msg.player.name + '님이 들어왔어요.');
        }
        break;
      case 'look': {
        // 다른 사람이 꾸미기를 바꿈 → 그 자리에서 옷 색·3D 장식을 다시 그린다.
        const p = state.players.get(msg.id);
        if (p) {
          p.look = msg.look || '';
          p.gender = sanitizeGender(msg.gender ?? p.gender);
          p.items = Array.isArray(msg.items) ? msg.items : [];
          hooks.onPeers?.(peerList());
        }
        break;
      }
      case 'leave': {
        const gone = state.players.get(msg.id);
        state.players.delete(msg.id);
        if (Number.isFinite(msg.online)) state.online = msg.online;
        hooks.onPeers?.(peerList()); hooks.onOnline?.(state.online);
        if (gone) showToast(gone.name + '님이 나갔어요.');
        break;
      }
      case 'move': {
        const p = state.players.get(msg.id);
        if (p) { p.x = msg.x; p.z = msg.z; p.rot = msg.rot; p.anim = msg.anim; hooks.onPeers?.(peerList()); }
        break;
      }
      case 'move-rejected':
        hooks.onSnap?.(msg.x, msg.z, msg.rot);
        break;
      case 'chat': {
        const entry = { id: msg.id, name: msg.name, text: msg.text, ts: msg.ts };
        state.chat.push(entry);
        if (state.chat.length > CHAT_HISTORY_MAX) state.chat.splice(0, state.chat.length - CHAT_HISTORY_MAX);
        renderChat();
        if (!state.chatOpen) { unread++; chatUnread.hidden = false; chatUnread.textContent = String(unread); hooks.onUnread?.(unread); }
        hooks.onBubble?.(msg.id === state.id ? 'mine' : msg.id, msg.name, msg.text);
        break;
      }
      case 'chat-rate':
        chatNote.textContent = '조금 천천히 보내 주세요. (1초에 한 개)';
        setTimeout(() => { if (chatNote.textContent.startsWith('조금')) chatNote.textContent = ''; }, 2000);
        break;
      case 'mission': {
        if (msg.missionId && msg.progress) state.progress[msg.missionId] = msg.progress;
        if (msg.event === 'start' && msg.id === state.id) playStartBeep();
        if (msg.event === 'finish') {
          if (msg.id === state.id) playFinishFanfare();
          if (msg.announcement) showToast('🏁 ' + msg.announcement);
          const bubble = ['🥇', '🥈', '🥉'][msg.place - 1] || '';
          hooks.onBubble?.(msg.id === state.id ? 'mine' : msg.id, msg.name,
            bubble + ' ' + msg.place + '위! ' + fmtSec(msg.timeMs) + '초 (+' + msg.points + '점)');
        }
        if (msg.event === 'expire' && msg.announcement) showToast(msg.announcement);
        // 미션 완주 점수도 장식 해금 점수에 들어간다 — 내 완주 소식에 score·unlockedItems·newlyUnlocked 가 함께 온다.
        if (msg.event === 'finish' && msg.id === state.id && Number.isFinite(msg.score)) {
          state.game.score = msg.score;
          if (Array.isArray(msg.unlockedItems)) state.game.unlockedItems = msg.unlockedItems.slice();
          hooks.onGame?.(state.game, { type: 'mission', msg });
        }
        renderMission(true);
        break;
      }
      case 'collected': {
        // 별을 주웠다는 서버 확인(나에게만 온다). 점수·열린 장식·collected 를 함께 맞춘다.
        const g = state.game;
        if (Number.isFinite(msg.score)) g.score = msg.score;
        if (Array.isArray(msg.unlockedItems)) g.unlockedItems = msg.unlockedItems.slice();
        if (msg.collected) g.collected = normalizeCollected(msg.collected);
        if (Array.isArray(msg.stamps)) g.stamps = msg.stamps.slice();
        hooks.onGame?.(state.game, { type: 'collected', msg });
        hooks.onCollected?.(msg);
        break;
      }
      case 'quizResult': {
        // 바위 퀴즈 결과(나에게만 온다). 맞히면 도장(+20점)과 열린 장식이 돌아온다.
        const g = state.game;
        if (Number.isFinite(msg.score)) g.score = msg.score;
        if (Array.isArray(msg.unlockedItems)) g.unlockedItems = msg.unlockedItems.slice();
        if (msg.collected) g.collected = normalizeCollected(msg.collected);
        if (Array.isArray(msg.stamps)) g.stamps = msg.stamps.slice();
        hooks.onGame?.(state.game, { type: 'quiz', msg });
        hooks.onQuizResult?.(msg);
        break;
      }
      case 'error':
        if (msg.code === 'pin') {
          // 이름이 PIN 으로 지켜지는데 세션이 맞지 않음 — 다시 연결해도 소용없으니 멈추고 알린다.
          state.closed = true;
          hooks.onNameRejected?.(msg.message || '이름을 확인할 수 없어요. 입장 화면에서 다시 시도해 주세요.');
          break;
        }
        state.error = msg.message || '요청을 처리할 수 없어요.';
        state.errorUntil = performance.now() + 3500;
        if (msg.missionId && !state.selected) state.selected = msg.missionId;
        renderMission(true);
        break;
      case 'reset':
        state.chat = [];
        unread = 0; chatUnread.hidden = true; chatUnread.textContent = ''; hooks.onUnread?.(0);
        for (const m of state.missions) state.progress[m.id] = { missionId: m.id, roundNo: 1, finishers: [], racing: [], scores: [], top: [] };
        state.game = { ...state.game, score: 0, unlockedItems: [], collected: { stars: [], golds: [] }, stamps: [] };
        hooks.onGame?.(state.game, { type: 'reset' });
        renderChat(); renderMission(true);
        break;
      default: break;
    }
  }

  // ── 연결(끊기면 다시) ──
  function connect() {
    if (state.closed) return;
    let ws;
    try { ws = new WebSocket(campRoomUrl(token, state.name, state.look, state.items, state.session, state.gender)); }
    catch { scheduleReconnect(); return; }
    state.ws = ws;
    ws.onopen = () => {
      state.retry = 0;
      const p = myPos();
      ws.send(JSON.stringify({ t: 'hello', x: clamp(p.x, -2000, 2000), z: clamp(p.z, -2000, 2000), r: p.rot || 0 }));
      renderMission(true);
    };
    ws.onmessage = ev => {
      let msg; try { msg = JSON.parse(ev.data); } catch { return; }
      try { handle(msg); } catch (err) { console.warn('camp room message', err); }
    };
    ws.onclose = () => { if (state.ws === ws) state.ws = null; if (!state.closed) scheduleReconnect(); };
    ws.onerror = () => { /* onclose 가 뒤따른다 */ };
  }
  function scheduleReconnect() {
    if (state.closed || state.reconnectTimer) return;
    const wait = Math.min(10000, 800 * Math.pow(2, Math.min(4, state.retry++)));
    state.reconnectTimer = setTimeout(() => { state.reconnectTimer = null; connect(); }, wait);
  }

  // ── 위치 보내기(10Hz, 멈춰 있으면 1Hz) ──
  function sendMove(x, z, rot, anim) {
    if (!state.ws || state.ws.readyState !== 1) return false;
    state.ws.send(JSON.stringify({ t: 'move', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: Math.round(rot * 1000) / 1000, a: anim | 0 }));
    return true;
  }

  // 경과 시간·버튼 상태 갱신 (미션 패널이 열려 있을 때만)
  const tickTimer = setInterval(() => {
    if (!state.closed && !missionCard.hidden) renderMission(false);
  }, 200);

  document.addEventListener('pointerdown', unlockSfx, { once: true, capture: true });
  connect();
  renderMission(true);

  return {
    sendMove,
    setMissionOpen,
    setChatOpen,
    // 꾸미기(옷 색·남자/여자·아이템)를 바꿔 방에 바로 알린다. 연결 전이면 다음 연결 주소에 실린다.
    setLook(look, items, gender) {
      state.look = look || '';
      if (gender !== undefined) state.gender = sanitizeGender(gender);
      state.items = sanitizeItems(items);
      if (state.ws && state.ws.readyState === 1) {
        try { state.ws.send(JSON.stringify({ t: 'look', look: state.look, gender: state.gender, items: state.items })); } catch { /* ignore */ }
      }
    },
    get online() { return state.online; },
    get id() { return state.id; },
    get connected() { return !!state.ws && state.ws.readyState === 1; },
    get game() { return state.game; },
    // 별 줍기·바위 퀴즈 제출 — 연결되어 있을 때만 보내고, 결과는 collected / quizResult 로 돌아온다.
    collect(kind, id) {
      if (!state.ws || state.ws.readyState !== 1) return false;
      try { state.ws.send(JSON.stringify({ t: 'collect', kind, id })); return true; } catch { return false; }
    },
    submitQuiz(rockId, answers) {
      if (!state.ws || state.ws.readyState !== 1 || !Array.isArray(answers)) return false;
      try { state.ws.send(JSON.stringify({ t: 'quiz', rockId, answers })); return true; } catch { return false; }
    },
    toast(text, ms, kind) { showToast(text, ms, kind); },
    peers: peerList,
    destroy() {
      state.closed = true;
      stopGuideAudio();
      clearInterval(tickTimer);
      clearTimeout(toastTimer);
      clearTimeout(state.reconnectTimer);
      try { state.ws?.close(); } catch { /* ignore */ }
      dock.remove(); toast.remove();
    }
  };
}
