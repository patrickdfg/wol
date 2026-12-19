// 온라인 월명동 캠프 공개 체험판(정적 GitHub Pages)이 붙는 서버 주소.
// 체험 입장·미션·월드 상태와 실시간 멀티플레이 방(WebSocket)은 codemaru.kr 의 Worker 가 맡는다.
// 기존 캠프 퀘스트 UI(홈의 퀘스트 목록·오늘의 R퀘스트 창·월드 안내자·장소 이름표·미션/체크표 메뉴·누적 점수)를
// 화면에서만 숨긴다. 코드와 서버 데이터는 그대로이므로 false 로 바꾸면 원래 화면이 그대로 돌아온다.
export const HIDE_LEGACY_QUESTS = true;
export const CAMP_API_ORIGIN = 'https://codemaru.kr';
export const CAMP_WORLD_ID = 'wolmyeongdong';
// 월드 iframe(srcdoc)의 CSP connect-src 에 그대로 넣는 값
export const CAMP_CONNECT_SRC = 'https://codemaru.kr wss://codemaru.kr';

export function campApiUrl(route, query = '') {
  return CAMP_API_ORIGIN + '/api/camp/' + route + (query ? '?' + query : '');
}

export function campRoomUrl(token, name = '', look = '', items = [], session = '', gender = '') {
  const url = new URL('/api/camp/room', CAMP_API_ORIGIN);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('world', CAMP_WORLD_ID);
  if (token) url.searchParams.set('token', token);
  if (name) url.searchParams.set('name', name);
  if (look) url.searchParams.set('look', look);
  if (gender) url.searchParams.set('gender', gender);
  if (Array.isArray(items) && items.length) url.searchParams.set('items', items.join(','));
  if (session) url.searchParams.set('session', session);
  return url.href;
}
