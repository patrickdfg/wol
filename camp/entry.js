// 캠프 입장 화면: 이름과 캐릭터(옷 색)를 정해 localStorage 에 저장하고, 그 값을 이름·캐릭터로 방에 보낸다.
// 이미 저장된 사람은 다시 묻지 않는다. 주소에 ?name=이름 이 있으면 이름 칸에 미리 채워 준다.
import { CAMP_LOOKS, DEFAULT_LOOK, lookById } from './camp-looks.js';

const STORAGE_KEY = 'ss-camp.profile.v1';

export function loadCampProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p.name !== 'string' || !p.name.trim()) return null;
    return { name: cleanName(p.name), look: lookById(p.look) ? p.look : DEFAULT_LOOK, clientId: p.clientId || makeClientId() };
  } catch { return null; }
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

function saveCampProfile(profile) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); } catch { /* 저장 못 해도 이번 방문은 진행 */ }
}

/**
 * 저장된 입장 정보가 있으면 그대로 돌려준다.
 * 없으면 이름 입력 + 캐릭터 선택 화면을 띄우고, '입장하기'를 누를 때까지 기다린다.
 * @returns {Promise<{name:string, look:string, clientId:string}>}
 */
export function ensureCampProfile({ nameParam = '' } = {}) {
  const saved = loadCampProfile();
  const wanted = cleanName(nameParam);
  if (saved && !wanted) return Promise.resolve(saved);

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

    const eyebrow = document.createElement('small'); eyebrow.className = 'camp-entry-eyebrow'; eyebrow.textContent = '온라인 월명동 · 공개 체험';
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

    const fieldset = document.createElement('fieldset'); fieldset.className = 'camp-entry-looks';
    const legend = document.createElement('legend'); legend.textContent = '캐릭터 고르기';
    const grid = document.createElement('div'); grid.className = 'look-grid'; grid.id = 'camp-entry-look-list';
    grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', '캐릭터 고르기');
    let selectedLook = saved?.look || DEFAULT_LOOK;
    const lookButtons = CAMP_LOOKS.map(look => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'look-card'; b.dataset.look = look.id;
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

    const go = document.createElement('button');
    go.type = 'submit'; go.id = 'camp-entry-go'; go.className = 'camp-entry-go'; go.textContent = '입장하기';
    const note = document.createElement('small'); note.id = 'camp-entry-note'; note.className = 'camp-entry-note';
    note.textContent = '입장 정보는 이 브라우저에만 저장돼요.';

    function syncGo() { go.disabled = !cleanName(nameInput.value); }
    nameInput.addEventListener('input', () => { syncGo(); note.textContent = '입장 정보는 이 브라우저에만 저장돼요.'; });

    form.append(eyebrow, title, hint, nameLabel, fieldset, go, note);
    overlay.append(form);
    document.body.append(overlay);
    syncLooks(); syncGo();

    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const name = cleanName(nameInput.value);
      if (!name) { note.textContent = '이름을 먼저 적어 주세요.'; nameInput.focus(); return; }
      const profile = { name, look: lookById(selectedLook) ? selectedLook : DEFAULT_LOOK, clientId: saved?.clientId || makeClientId() };
      saveCampProfile(profile);
      overlay.remove();
      resolve(profile);
    });
    setTimeout(() => { try { nameInput.focus({ preventScroll: true }); } catch { /* ignore */ } }, 30);
  });
}
