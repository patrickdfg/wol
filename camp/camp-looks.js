// 캠프 캐릭터(옷 색) 선택 목록. 입장 화면(entry.js)·아바타(camp-avatar.js)·방(world-net.js)이 같은 id 를 쓴다.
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
