// 캠프 입장 화면: 이름·캐릭터(옷 색)·꾸미기 아이템·PIN 4자리를 정해 localStorage 에 저장하고, 그 값을 이름·캐릭터로 방에 보낸다.
// 이미 저장된 사람은 다시 묻지 않는다. 주소에 ?name=이름 이 있으면 이름 칸에 미리 채워 준다.
// 이름 보호(PIN): 서버(codemaru.kr/api/camp/name-auth)가 이름별로 PIN 해시와 기기 세션 토큰을 보관한다.
import { CAMP_LOOKS, CAMP_ITEMS, CAMP_GENDERS, ITEM_UNLOCK_SCORES, DEFAULT_LOOK, lookById, sanitizeItems, sanitizeGender } from './camp-looks.js';
import { campApiUrl } from './config.js';

const STORAGE_KEY = 'ss-camp.profile.v1';

export function loadCampProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p.name !== 'string' || !p.name.trim()) return null;
    return normalizeProfile(p);
  } catch { return null; }
}

// 예전 저장값({name, look, clientId})도 그대로 이어 쓴다 — items/pin/session 이 없으면 빈 값으로 채운다.
function normalizeProfile(p) {
  return {
    name: cleanName(p.name),
    look: lookById(p.look) ? p.look : DEFAULT_LOOK,
    gender: sanitizeGender(p.gender),
    items: sanitizeItems(p.items),
    pin: /^\d{4}$/.test(String(p.pin || '')) ? String(p.pin) : '',
    session: typeof p.session === 'string' ? p.session : '',
    clientId: p.clientId || makeClientId()
  };
}

function cleanName(raw) {
  const s = String(raw || '').normalize('NFC').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 12).join('').trim();
}

function makeClientId() {
  const buf = new Uint8Array(8);
  try { crypto.getRandomValues(buf); } catch { for (let i = 0; i < 8; i++) buf[i] = Math.floor(Math.random() * 256); }
  return Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
}

export function saveCampProfile(profile) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); } catch { /* 저장 못 해도 이번 방문은 진행 */ }
}

/** 월드 꾸미기 패널에서 옷 색·남자/여자·아이템을 바꾸면 저장된 입장 정보에도 바로 반영한다 */
export function updateCampLook({ look, items, gender }) {
  const cur = loadCampProfile();
  if (!cur) return null;
  const next = {
    ...cur,
    look: lookById(look) ? look : cur.look,
    gender: gender === undefined ? cur.gender : sanitizeGender(gender),
    items: items === undefined ? cur.items : sanitizeItems(items)
  };
  saveCampProfile(next);
  return next;
}

/** 이름 보호 확인/등록. PIN 원문은 요청 본문에만 실리고 저장되지 않는다. */
export async function authorizeCampName({ name, pin = '', session = '' }) {
  const payload = { name: cleanName(name) };
  if (pin) payload.pin = String(pin);
  if (session) payload.session = session;
  let response;
  try {
    response = await fetch(campApiUrl('name-auth'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'omit', cache: 'no-store', redirect: 'error'
    });
  } catch {
    throw Object.assign(new Error('서버에 연결할 수 없습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.'), { code: 'network' });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) {
    throw Object.assign(new Error(data?.error || '이름을 확인할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'), { code: data?.code || 'name', status: response.status });
  }
  return { protected: !!data.protected, session: data.session || '' };
}

/** 저장된 입장 정보가 아직 유효한지(보호된 이름이면 세션이 맞는지) 서버에 확인하고 세션을 갱신한다 */
export async function authorizeCampProfile(profile) {
  const res = await authorizeCampName(profile);
  const next = normalizeProfile({ ...profile, session: res.session || profile.session || '' });
  saveCampProfile(next);
  return { ...next, protected: res.protected, verified: true };
}

/**
 * 저장된 입장 정보가 있으면 그대로 돌려준다.
 * 없으면(또는 preset/message 로 다시 물을 때) 이름·캐릭터·아이템·PIN 입력 화면을 띄우고,
 * '입장하기'를 누르면 서버에서 이름 보호를 확인한 뒤 resolve 한다.
 * @returns {Promise<{name:string, look:string, items:string[], pin:string, session:string, clientId:string, verified?:boolean}>}
 */
export function ensureCampProfile({ nameParam = '', preset = null, message = '' } = {}) {
  const saved = preset ? normalizeProfile(preset) : loadCampProfile();
  const wanted = cleanName(nameParam);
  if (saved && !wanted && !preset && !message) return Promise.resolve(saved);

  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.id = 'camp-entry';
    overlay.className = 'camp-entry';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'camp-entry-title');

    const form = document.createElement('form');
    form.className = 'camp-entry-card';
    form.id = 'camp-entry-form';
    form.noValidate = false;

    const eyebrow = document.createElement('small'); eyebrow.className = 'camp-entry-eyebrow'; eyebrow.textContent = '온라인 월명동';
    const title = document.createElement('h2'); title.id = 'camp-entry-title'; title.textContent = '캠프에 들어가요';
    const hint = document.createElement('p'); hint.className = 'camp-entry-hint';
    hint.textContent = '이름과 캐릭터를 정하면 월명동에서 다른 사람과 함께 걸을 수 있어요.';

    const nameLabel = document.createElement('label'); nameLabel.className = 'camp-entry-field';
    const nameCap = document.createElement('span'); nameCap.textContent = '이름 (12자까지)';
    const nameInput = document.createElement('input');
    nameInput.id = 'camp-entry-name'; nameInput.name = 'name'; nameInput.type = 'text';
    nameInput.maxLength = 12; nameInput.autocomplete = 'off'; nameInput.placeholder = '예: 민수';
    nameInput.value = wanted || saved?.name || '';
    nameLabel.append(nameCap, nameInput);

    // 캐릭터 모습: 남자 / 여자 (나중에 월드 꾸미기에서도 바꿀 수 있다)
    const genderSet = document.createElement('fieldset'); genderSet.className = 'camp-entry-genders';
    const genderLegend = document.createElement('legend'); genderLegend.textContent = '캐릭터 (남자 / 여자)';
    const genderRow = document.createElement('div'); genderRow.className = 'gender-grid'; genderRow.id = 'camp-entry-gender-list';
    genderRow.setAttribute('role', 'radiogroup'); genderRow.setAttribute('aria-label', '캐릭터 남자 여자');
    let selectedGender = sanitizeGender(saved?.gender);
    const genderButtons = CAMP_GENDERS.map(g => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'gender-pill'; b.dataset.gender = g.id;
      b.setAttribute('role', 'radio');
      const icon = document.createElement('span'); icon.className = 'gender-icon'; icon.textContent = g.icon; icon.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span'); name.className = 'gender-name'; name.textContent = g.name;
      b.append(icon, name);
      b.addEventListener('click', () => { selectedGender = sanitizeGender(g.id); syncGenders(); });
      return b;
    });
    function syncGenders() {
      for (const b of genderButtons) {
        const on = b.dataset.gender === selectedGender;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-checked', String(on));
      }
    }
    genderRow.append(...genderButtons);
    genderSet.append(genderLegend, genderRow);

    const fieldset = document.createElement('fieldset'); fieldset.className = 'camp-entry-looks';
    const legend = document.createElement('legend'); legend.textContent = '캐릭터 고르기';
    const grid = document.createElement('div'); grid.className = 'look-grid'; grid.id = 'camp-entry-look-list';
    grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', '캐릭터 고르기');
    let selectedLook = saved?.look || DEFAULT_LOOK;
    const lookButtons = CAMP_LOOKS.map(look => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'look-card'; b.dataset.look = look.id;
      b.setAttribute('role', 'radio');
      const swatch = document.createElement('span'); swatch.className = 'look-swatch'; swatch.style.background = look.coat;
      const icon = document.createElement('span'); icon.className = 'look-icon'; icon.textContent = look.icon;
      const name = document.createElement('span'); name.className = 'look-name'; name.textContent = look.name;
      swatch.append(icon); b.append(swatch, name);
      b.addEventListener('click', () => { selectedLook = look.id; syncLooks(); });
      return b;
    });
    function syncLooks() {
      for (const b of lookButtons) {
        const on = b.dataset.look === selectedLook;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-checked', String(on));
      }
    }
    grid.append(...lookButtons);
    fieldset.append(legend, grid);

    // 꾸미기 아이템은 탐방에서 별·황금 별·바위 도장으로 점수를 모으면 차례로 열린다 — 입장 화면에서는 필요 점수만 미리 보여 준다.
    const itemSet = document.createElement('fieldset'); itemSet.className = 'camp-entry-items';
    const itemLegend = document.createElement('legend'); itemLegend.textContent = '꾸미기 아이템 (탐방 점수를 모으면 열려요)';
    const itemGrid = document.createElement('div'); itemGrid.className = 'item-grid'; itemGrid.id = 'camp-entry-item-list';
    itemGrid.setAttribute('role', 'list'); itemGrid.setAttribute('aria-label', '꾸미기 아이템 열림 점수');
    const itemButtons = [...CAMP_ITEMS]
      .sort((a, b) => (ITEM_UNLOCK_SCORES[a.id] ?? 999) - (ITEM_UNLOCK_SCORES[b.id] ?? 999))
      .map(item => {
        const need = ITEM_UNLOCK_SCORES[item.id] ?? 0;
        const chip = document.createElement('div'); chip.className = 'item-chip locked'; chip.dataset.item = item.id;
        chip.setAttribute('role', 'listitem'); chip.title = `${item.note || item.name} · ${need}점을 모으면 열려요`;
        const icon = document.createElement('span'); icon.className = 'item-icon'; icon.textContent = item.icon; icon.setAttribute('aria-hidden', 'true');
        const name = document.createElement('span'); name.className = 'item-name'; name.textContent = item.name;
        const lock = document.createElement('span'); lock.className = 'item-lock'; lock.textContent = `🔒 ${need}점`;
        chip.append(icon, name, lock);
        return chip;
      });
    itemGrid.append(...itemButtons);
    const itemNote = document.createElement('small'); itemNote.className = 'camp-entry-itemnote';
    itemNote.textContent = '별 +5점 · 황금 별 +25점 · 바위 도장 +20점을 모아 꾸미기에서 입어 보세요.';
    itemSet.append(itemLegend, itemGrid, itemNote);

    // 이름 보호: 4자리 PIN (비워도 된다 — 나중에 처음 정할 수 있다)
    const pinLabel = document.createElement('label'); pinLabel.className = 'camp-entry-field camp-entry-pin';
    const pinCap = document.createElement('span'); pinCap.textContent = 'PIN 4자리 (내 점수 보호 · 비워도 돼요)';
    const pinInput = document.createElement('input');
    pinInput.id = 'camp-entry-pin'; pinInput.name = 'pin'; pinInput.type = 'text';
    pinInput.inputMode = 'numeric'; pinInput.maxLength = 4; pinInput.autocomplete = 'off';
    pinInput.placeholder = '예: 1234'; pinInput.value = saved?.pin || '';
    pinInput.addEventListener('input', () => {
      pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 4);
      setNote(defaultPinNote());
    });
    const pinHint = document.createElement('small'); pinHint.className = 'camp-entry-pinhint';
    pinHint.textContent = '다른 사람이 같은 이름으로 내 점수를 가져가지 못하게 해요. 이 브라우저에 기억돼요.';
    pinLabel.append(pinCap, pinInput, pinHint);

    const go = document.createElement('button'); go.type = 'submit'; go.id = 'camp-entry-go'; go.className = 'camp-entry-go'; go.textContent = '입장하기';
    const note = document.createElement('small'); note.id = 'camp-entry-note'; note.className = 'camp-entry-note';
    function defaultPinNote() { return '입장 정보는 이 브라우저에만 저장돼요.'; }
    function setNote(text, error = false) {
      note.textContent = text;
      note.classList.toggle('error', !!error);
      note.setAttribute('role', error ? 'alert' : 'status');
    }

    function syncGo() { go.disabled = !cleanName(nameInput.value) || go.dataset.busy === '1'; }
    nameInput.addEventListener('input', () => { syncGo(); setNote(defaultPinNote()); });

    form.append(eyebrow, title, hint, nameLabel, genderSet, fieldset, itemSet, pinLabel, go, note);
    overlay.append(form);
    document.body.append(overlay);
    syncGenders(); syncLooks(); syncGo();
    if (message) setNote(message, true); else setNote(defaultPinNote());

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const name = cleanName(nameInput.value);
      if (!name) { setNote('이름을 먼저 적어 주세요.', true); nameInput.focus(); return; }
      const pinText = pinInput.value.trim();
      if (pinText && !/^\d{4}$/.test(pinText)) { setNote('PIN은 숫자 4자리로 입력해 주세요.', true); pinInput.focus(); return; }
      go.dataset.busy = '1'; syncGo();
      setNote('이름을 확인하고 있어요…');
      try {
        // 같은 이름으로 다시 들어오는 경우에는 저장된 세션 토큰을 함께 보내 PIN 을 다시 묻지 않는다.
        const sameName = saved?.name === name;
        const res = await authorizeCampName({ name, pin: pinText, session: sameName ? saved.session || '' : '' });
        const profile = {
          name,
          look: lookById(selectedLook) ? selectedLook : DEFAULT_LOOK,
          gender: sanitizeGender(selectedGender),
          items: sanitizeItems(saved?.items || []),
          pin: pinText,
          session: res.session || (sameName ? saved.session || '' : ''),
          clientId: saved?.clientId || makeClientId()
        };
        saveCampProfile(profile);
        overlay.remove();
        resolve({ ...profile, protected: res.protected, verified: true });
      } catch (err) {
        delete go.dataset.busy; syncGo();
        setNote(err?.message || '이름을 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.', true);
        if (err?.code === 'pin-format') pinInput.focus();
      }
    });
    setTimeout(() => { try { nameInput.focus({ preventScroll: true }); } catch { /* ignore */ } }, 30);
  });
}
