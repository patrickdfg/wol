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
