// 미션 효과음 — Web Audio 로 만든 짧은 신호음(외부 음원 파일 없음).
// 브라우저는 사용자 동작(클릭·키) 뒤에만 소리를 허용하므로 unlockSfx() 를 클릭 처리에서 먼저 부른다.
let ctx = null;

function audio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

export function unlockSfx() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

function tone(ac, freq, at, dur, type = 'triangle', peak = 0.16) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + at);
  gain.gain.setValueAtTime(0.0001, ac.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(peak, ac.currentTime + at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(ac.currentTime + at);
  osc.stop(ac.currentTime + at + dur + 0.05);
}

/** 출발: 짧게 올라가는 두 음 (삐-빙) */
export function playStartBeep() {
  const ac = audio();
  if (!ac) return;
  tone(ac, 659.25, 0.00, 0.11, 'triangle', 0.14); // E5
  tone(ac, 880.00, 0.10, 0.18, 'triangle', 0.16); // A5
}

/** 완주: 밝은 팡파레 (도-미-솔-도 + 도미솔도 화음) */
export function playFinishFanfare() {
  const ac = audio();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 E5 G5 C6
  notes.forEach((f, i) => {
    tone(ac, f, 0.00 + i * 0.085, 0.24, 'triangle', 0.16);
    tone(ac, f / 2, 0.00 + i * 0.085, 0.24, 'sine', 0.05);
  });
  notes.forEach(f => {
    tone(ac, f, 0.40, 0.85, 'triangle', 0.11);
    tone(ac, f, 0.40, 0.85, 'sine', 0.05);
  });
}

/** 길 위 별: 짧고 밝은 '딩!' (B5 → E6) */
export function playStarChime() {
  const ac = audio();
  if (!ac) return;
  tone(ac, 987.77, 0.00, 0.10, 'triangle', 0.15); // B5
  tone(ac, 1318.51, 0.07, 0.30, 'triangle', 0.17); // E6
  tone(ac, 2637.02, 0.07, 0.15, 'sine', 0.05); // E7 반짝
}

/** 황금 별: 반짝 올라가는 아르페지오 (C6 E6 G6 C7) + 잔향 */
export function playGoldenChime() {
  const ac = audio();
  if (!ac) return;
  const notes = [1046.50, 1318.51, 1567.98, 2093.00]; // C6 E6 G6 C7
  notes.forEach((f, i) => {
    tone(ac, f, i * 0.075, 0.22, 'triangle', 0.15);
    tone(ac, f * 2, i * 0.075, 0.12, 'sine', 0.04);
  });
  notes.forEach(f => tone(ac, f, 0.34, 0.55, 'triangle', 0.09));
  tone(ac, 523.25, 0.34, 0.55, 'sine', 0.06); // C5
}

/** 도장 쾅: 낮게 쿵 하고 밝게 확인 */
export function playStampChime() {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const thump = ac.createOscillator(), gain = ac.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(190, t);
  thump.frequency.exponentialRampToValueAtTime(70, t + 0.12);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  thump.connect(gain).connect(ac.destination);
  thump.start(t);
  thump.stop(t + 0.2);
  tone(ac, 783.99, 0.10, 0.22, 'triangle', 0.12); // G5
  tone(ac, 1046.50, 0.18, 0.36, 'triangle', 0.14); // C6
  tone(ac, 1567.98, 0.26, 0.40, 'sine', 0.05); // G6
}

/** 새 장식 해금: 환호 팡파레 (솔-도-미-솔-도 + 반짝이는 화음) */
export function playUnlockFanfare() {
  const ac = audio();
  if (!ac) return;
  const notes = [783.99, 1046.50, 1318.51, 1567.98, 2093.00]; // G5 C6 E6 G6 C7
  notes.forEach((f, i) => {
    tone(ac, f, i * 0.08, 0.26, 'triangle', 0.16);
    tone(ac, f / 2, i * 0.08, 0.26, 'sine', 0.05);
  });
  [1046.50, 1318.51, 1567.98, 2093.00].forEach(f => {
    tone(ac, f, 0.46, 0.9, 'triangle', 0.1);
    tone(ac, f * 2, 0.46, 0.5, 'sine', 0.035);
  });
}

/** 아쉬움: 짧게 내려가는 두 음 */
export function playMissBlip() {
  const ac = audio();
  if (!ac) return;
  tone(ac, 392.00, 0.00, 0.12, 'sine', 0.10); // G4
  tone(ac, 311.13, 0.11, 0.22, 'sine', 0.10); // Eb4
}

// ── 물놀이(수영) 효과음: 외부 음원 없이 짧은 노이즈를 걸러 물소리를 만든다 ──
function splashNoise(ac, at, dur, peak, freq, q = 1) {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const k = 1 - i / len;
    data[i] = (Math.random() * 2 - 1) * k * k;
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, ac.currentTime + at);
  filter.Q.value = q;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(peak, ac.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(ac.currentTime + at);
  src.stop(ac.currentTime + at + dur + 0.02);
}

/** 물에 풍덩: 낮게 잠기는 '풍' + 지글거리는 물보라 */
export function playSplash() {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(250, t);
  osc.frequency.exponentialRampToValueAtTime(76, t + 0.16);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  osc.connect(gain).connect(ac.destination);
  osc.start(t); osc.stop(t + 0.26);
  splashNoise(ac, 0, 0.26, 0.075, 1500, 0.7);
  splashNoise(ac, 0.05, 0.32, 0.05, 900, 1.1);
}

/** 헤엄칠 때 가볍게 첨벙 */
export function playStroke() {
  const ac = audio();
  if (!ac) return;
  splashNoise(ac, 0, 0.15, 0.032, 1100 + Math.random() * 600, 1.3);
  tone(ac, 560 + Math.random() * 120, 0.02, 0.09, 'sine', 0.018);
}

/** 물가로 나올 때 짧게 철벅 */
export function playSwimExit() {
  const ac = audio();
  if (!ac) return;
  splashNoise(ac, 0, 0.2, 0.045, 1250, 0.9);
}
