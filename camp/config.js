// 온라인 월명동 캠프 공개 체험판(정적 GitHub Pages)이 붙는 서버 주소.
// 체험 입장·미션·월드 상태와 실시간 멀티플레이 방(WebSocket)은 codemaru.kr 의 Worker 가 맡는다.
export const CAMP_API_ORIGIN = 'https://codemaru.kr';
export const CAMP_WORLD_ID = 'wolmyeongdong';
// 월드 iframe(srcdoc)의 CSP connect-src 에 그대로 넣는 값
export const CAMP_CONNECT_SRC = 'https://codemaru.kr wss://codemaru.kr';

export function campApiUrl(route, query = '') {
  return CAMP_API_ORIGIN + '/api/camp/' + route + (query ? '?' + query : '');
}

export function campRoomUrl(token, name = '') {
  const url = new URL('/api/camp/room', CAMP_API_ORIGIN);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('world', CAMP_WORLD_ID);
  if (token) url.searchParams.set('token', token);
  if (name) url.searchParams.set('name', name);
  return url.href;
}
