// 캠프 캐릭터(옷 색·꾸미기 아이템) 선택 목록. 입장 화면(entry.js)·아바타(camp-avatar.js)·방(world-net.js)·월드 꾸미기 패널(world-view.js)이 같은 id 를 쓴다.
// three.js 를 쓰지 않아 홈 화면에서도 가볍게 불러올 수 있다.
export const CAMP_LOOKS = Object.freeze([
  { id: 'pine', name: '솔잎 초록', coat: '#176657', icon: '🌲' },
  { id: 'sky', name: '하늘 파랑', coat: '#346885', icon: '💧' },
  { id: 'gold', name: '달빛 금색', coat: '#c9972f', icon: '⭐' },
  { id: 'rose', name: '진달래 분홍', coat: '#c25f7a', icon: '🌷' },
  { id: 'violet', name: '오동 보라', coat: '#6f5bb8', icon: '🍇' },
  { id: 'sand', name: '흙빛 갈색', coat: '#96703f', icon: '🪨' }
]);
export const DEFAULT_LOOK = 'pine';
export function lookById(id) {
  return CAMP_LOOKS.find(l => l.id === id) || null;
}

// 캐릭터 모습(남자/여자) — 입장 화면·꾸미기 패널·3D 아바타(camp-avatar.js)·방(look 메시지 gender)이 같은 id 를 쓴다.
export const CAMP_GENDERS = Object.freeze([
  { id: 'boy', name: '남자', icon: '👦' },
  { id: 'girl', name: '여자', icon: '👧' }
]);
export const DEFAULT_GENDER = 'boy';
export function genderById(id) {
  return CAMP_GENDERS.find(g => g.id === id) || null;
}
/** 서버(wol-camp-core.js sanitizeGender)와 같은 규칙: 'boy' | 'girl' 만 통과, 나머지는 기본(남자) */
export function sanitizeGender(raw) {
  const id = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return genderById(id) ? id : DEFAULT_GENDER;
}

// 3D 장식(js/scene/camp-rewards.js 의 decorate)이 아는 아이템 id 와 순서 그대로다.
// 옷 색(CAMP_LOOKS) 6종은 0점부터 무료이고, 3D 장식(CAMP_ITEMS)은 점수를 모으면 차례로 열린다.
export const CAMP_ITEMS = Object.freeze([
  { id: 'cape', name: '망토', icon: '🧣', note: '어깨 뒤로 흐르는 금테 망토' },
  { id: 'crown', name: '면류관', icon: '👑', note: '머리 위 금빛 면류관' },
  { id: 'armor', name: '전투복', icon: '🛡️', note: '은빛 갑옷 (망토 대신 전투복이 보여요)' },
  { id: 'star', name: '교사 별', icon: '⭐', note: '가슴에 다는 별 배지' },
  { id: 'glow', name: '빛나는 효과', icon: '✨', note: '발밑과 팔찌에 번지는 빛' }
]);
// 점수로 열리는 3D 장식의 필요 점수. 서버(patrickdfg/codemaru-platform worker/wol-camp-game.js ITEM_UNLOCK_SCORES)와 같은 값이다.
export const ITEM_UNLOCK_SCORES = Object.freeze({
  cape: 50,   // 망토
  star: 100,  // 교사 별
  armor: 150, // 전투복
  crown: 200, // 면류관
  glow: 300   // 빛나는 효과
});
export function itemUnlockScore(id) {
  return ITEM_UNLOCK_SCORES[id] ?? 0;
}
export const ITEM_IDS = Object.freeze(CAMP_ITEMS.map(i => i.id));
export function itemById(id) {
  return CAMP_ITEMS.find(i => i.id === id) || null;
}

/** 서버(wol-camp-core.js sanitizeItems)와 같은 규칙: 허용 목록 밖은 버리고 중복을 없애 정해진 순서로 */
export function sanitizeItems(list) {
  const raw = Array.isArray(list) ? list : typeof list === 'string' ? list.split(',') : [];
  const picked = new Set(raw.map(v => String(v).trim().toLowerCase()));
  return ITEM_IDS.filter(id => picked.has(id));
}
