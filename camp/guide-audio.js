// 월드 '안내 듣기' — 성령말씀 사이트(patrickdfg/sayeon)의 돌 안내 음성을 그대로 재생한다(읽기 전용 연결, sayeon 수정 없음).
// 출처: patrickdfg/sayeon admin/stone-guide-viewer.js 의 STONES 목록 → https://patrickdfg.github.io/sayeon/admin/stone-guides.html#<id>
// 찾음: 성자바위(seongja-bawi) → /sayeon/stones/audio/1-guide.mp3 (176.6초)
//       낙타바위(nakta-bawi)  → /sayeon/stones/audio/17-guide.mp3 (177.8초)
// 없음: 성령폭포 — 돌 안내 목록(28곳)에 성령폭포/폭포 음성이 없다.
export const LANDMARK_GUIDES = Object.freeze({
  saint: Object.freeze({
    place: '성자바위', audioId: 'seongja-bawi',
    url: 'https://patrickdfg.github.io/sayeon/stones/audio/1-guide.mp3', durationSec: 176.6
  }),
  camel: Object.freeze({
    place: '낙타바위', audioId: 'nakta-bawi',
    url: 'https://patrickdfg.github.io/sayeon/stones/audio/17-guide.mp3', durationSec: 177.8
  }),
  spiritfalls: Object.freeze({
    place: '성령폭포', audioId: null, url: null,
    note: '성령폭포 안내 음성은 성령말씀 돌 안내 목록(28곳)에 없어요.'
  })
});

let audio = null;
let playingKey = null;
const watchers = new Set();

export function guideForPlace(placeId) {
  return LANDMARK_GUIDES[placeId] || null;
}

function notify() {
  for (const fn of watchers) { try { fn(playingKey); } catch { /* ignore */ } }
}

export function onGuideAudioChange(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

export function stopGuideAudio() {
  if (audio) { try { audio.pause(); audio.src = ''; } catch { /* ignore */ } }
  audio = null; playingKey = null; notify();
}

/** 같은 안내를 다시 누르면 멈추고, 다른 안내를 누르면 바꿔 재생한다. key 는 placeId */
export function toggleGuideAudio(placeId) {
  const guide = guideForPlace(placeId);
  if (!guide || !guide.url) return false;
  if (playingKey === placeId) { stopGuideAudio(); return true; }
  stopGuideAudio();
  audio = new Audio(guide.url);
  audio.preload = 'auto';
  audio.addEventListener('ended', () => { if (playingKey === placeId) stopGuideAudio(); });
  audio.addEventListener('error', () => { if (playingKey === placeId) stopGuideAudio(); });
  playingKey = placeId;
  notify();
  audio.play().catch(() => { if (playingKey === placeId) stopGuideAudio(); });
  return true;
}
